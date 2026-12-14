package main

import (
	"net"
	"net/http"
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

// ipRateLimiter allows each client IP a steady rate of requests with a burst.
// It guards the auth endpoints against password guessing.
type ipRateLimiter struct {
	mu       sync.Mutex
	limiters map[string]*rate.Limiter
	every    time.Duration
	burst    int
}

func newIPRateLimiter(every time.Duration, burst int) *ipRateLimiter {
	l := &ipRateLimiter{limiters: map[string]*rate.Limiter{}, every: every, burst: burst}
	go func() {
		for range time.Tick(10 * time.Minute) {
			l.mu.Lock()
			l.limiters = map[string]*rate.Limiter{}
			l.mu.Unlock()
		}
	}()
	return l
}

func (l *ipRateLimiter) allow(ip string) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	lim, ok := l.limiters[ip]
	if !ok {
		lim = rate.NewLimiter(rate.Every(l.every), l.burst)
		l.limiters[ip] = lim
	}
	return lim.Allow()
}

func (l *ipRateLimiter) handler(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		ip, _, err := net.SplitHostPort(r.RemoteAddr)
		if err != nil {
			ip = r.RemoteAddr
		}
		if !l.allow(ip) {
			w.Header().Set("Retry-After", "60")
			respondWithError(w, 429, "Too many attempts, try again in a minute")
			return
		}
		next.ServeHTTP(w, r)
	})
}
