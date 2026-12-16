package main

import (
	"crypto/subtle"
	"fmt"
	"math"
	"net"
	"net/http"
	"net/netip"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/AryanBhatDev/blogrss/apps/api/internal/database"
	"golang.org/x/time/rate"
)

type authedHandler func(http.ResponseWriter, *http.Request, database.User)

// middleware authenticates the request from its access token and passes the
// user to the handler. 401 tells the client to refresh its session.
func (apiCfg *apiConfig) middleware(handler authedHandler) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		token, err := accessTokenFromRequest(r)
		if err != nil {
			respondWithError(w, 401, "Not signed in")
			return
		}

		userID, err := apiCfg.parseAccessToken(token)
		if err != nil {
			respondWithError(w, 401, err.Error())
			return
		}

		user, err := apiCfg.DB.GetUserByID(r.Context(), userID)
		if err != nil {
			respondWithError(w, 401, errInvalidToken.Error())
			return
		}

		handler(w, r, user)
	}
}

// requireCSRFToken turns down a write unless its X-CSRF-Token header repeats
// the CSRF cookie: another site can make the browser send our cookies, but it
// can't read them.
func requireCSRFToken(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.Method {
		case "POST", "PUT", "PATCH", "DELETE":
			cookie, err := r.Cookie(csrfCookieName)
			if err != nil || cookie.Value == "" ||
				subtle.ConstantTimeCompare([]byte(r.Header.Get(csrfHeaderName)), []byte(cookie.Value)) != 1 {
				// The code tells the web app this 403 is the one a session
				// renewal fixes, unlike any other.
				respondWithJson(w, 403, struct {
					Error string `json:"error"`
					Code  string `json:"code"`
				}{"CSRF token is missing or wrong", "csrf"})
				return
			}
		}
		next.ServeHTTP(w, r)
	})
}

// ipRateLimiter allows each client IP a steady rate of requests with a burst.
// It guards the auth endpoints against password guessing.
type ipRateLimiter struct {
	mu       sync.Mutex
	limiters map[string]*rate.Limiter
	every    time.Duration
	burst    int
	// trustedProxies may name the real client in X-Forwarded-For.
	trustedProxies []netip.Prefix
	now            func() time.Time
}

// newIPRateLimiter tells the time with now, or time.Now when it is nil.
func newIPRateLimiter(every time.Duration, burst int, trustedProxies []netip.Prefix, now func() time.Time) *ipRateLimiter {
	if now == nil {
		now = time.Now
	}
	l := &ipRateLimiter{
		limiters:       map[string]*rate.Limiter{},
		every:          every,
		burst:          burst,
		trustedProxies: trustedProxies,
		now:            now,
	}
	go func() {
		for range time.Tick(10 * time.Minute) {
			l.mu.Lock()
			l.limiters = map[string]*rate.Limiter{}
			l.mu.Unlock()
		}
	}()
	return l
}

// allow takes one attempt for ip, or says how long until the next one.
func (l *ipRateLimiter) allow(ip string) (bool, time.Duration) {
	l.mu.Lock()
	defer l.mu.Unlock()
	lim, ok := l.limiters[ip]
	if !ok {
		lim = rate.NewLimiter(rate.Every(l.every), l.burst)
		l.limiters[ip] = lim
	}
	now := l.now()
	res := lim.ReserveN(now, 1)
	if wait := res.DelayFrom(now); wait > 0 {
		res.CancelAt(now)
		return false, wait
	}
	return true, 0
}

func (l *ipRateLimiter) handler(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if ok, wait := l.allow(l.clientIP(r)); !ok {
			seconds := int(math.Ceil(wait.Seconds()))
			unit := "seconds"
			if seconds == 1 {
				unit = "second"
			}
			w.Header().Set("Retry-After", strconv.Itoa(seconds))
			respondWithError(w, 429, fmt.Sprintf("Too many attempts, try again in %d %s", seconds, unit))
			return
		}
		next.ServeHTTP(w, r)
	})
}

// clientIP is the address the request came from. Behind a trusted proxy (the
// web app's /api rewrite, or nginx) that is the rightmost X-Forwarded-For
// entry the proxies did not add themselves: entries further left are
// whatever the client chose to send.
func (l *ipRateLimiter) clientIP(r *http.Request) string {
	peer, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		peer = r.RemoteAddr
	}
	if !l.trusted(peer) {
		return peer
	}
	hops := strings.Split(strings.Join(r.Header.Values("X-Forwarded-For"), ","), ",")
	for i := len(hops) - 1; i >= 0; i-- {
		hop := strings.TrimSpace(hops[i])
		if hop == "" {
			continue
		}
		if !l.trusted(hop) {
			return hop
		}
		peer = hop
	}
	return peer
}

func (l *ipRateLimiter) trusted(ip string) bool {
	addr, err := netip.ParseAddr(ip)
	if err != nil {
		return false
	}
	addr = addr.Unmap()
	for _, p := range l.trustedProxies {
		if p.Contains(addr) {
			return true
		}
	}
	return false
}

// parseTrustedProxies reads TRUSTED_PROXIES: comma-separated IPs or CIDRs.
func parseTrustedProxies(s string) ([]netip.Prefix, error) {
	var prefixes []netip.Prefix
	for _, part := range strings.Split(s, ",") {
		part = strings.TrimSpace(part)
		if part == "" {
			continue
		}
		if !strings.Contains(part, "/") {
			addr, err := netip.ParseAddr(part)
			if err != nil {
				return nil, fmt.Errorf("TRUSTED_PROXIES: %q is not an IP or CIDR", part)
			}
			prefixes = append(prefixes, netip.PrefixFrom(addr, addr.BitLen()))
			continue
		}
		p, err := netip.ParsePrefix(part)
		if err != nil {
			return nil, fmt.Errorf("TRUSTED_PROXIES: %q is not an IP or CIDR", part)
		}
		prefixes = append(prefixes, p.Masked())
	}
	return prefixes, nil
}
