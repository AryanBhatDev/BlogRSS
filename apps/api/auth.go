package main

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/AryanBhatDev/blogrss/apps/api/internal/database"
	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"
)

const (
	accessTokenTTL    = 15 * time.Minute
	refreshTokenTTL   = 30 * 24 * time.Hour
	accessCookieName  = "blogrss_access"
	refreshCookieName = "blogrss_refresh"
	refreshCookiePath = "/api/v1/auth"
	// The whole site, so the web app's server can tell a reader is signed in.
	accessCookiePath   = "/"
	bcryptCost         = 12
	minPasswordLength  = 8
	maxPasswordBytes   = 72 // bcrypt ignores anything longer
	jwtIssuer          = "blogrss"
	minJWTSecretLength = 32
)

var (
	errInvalidCredentials = errors.New("email or password is incorrect")
	errInvalidToken       = errors.New("session is invalid or has expired")
)

func hashPassword(password string) (string, error) {
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcryptCost)
	if err != nil {
		return "", err
	}
	return string(hash), nil
}

// checkPassword compares in constant time. An empty hash (an account created
// before passwords were hashed) never matches.
func checkPassword(hash, password string) bool {
	if hash == "" {
		return false
	}
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(password)) == nil
}

// dummyHash is compared against when no user has the given email, so a login
// for an unknown email takes as long as one with a wrong password.
var dummyHash, _ = bcrypt.GenerateFromPassword([]byte("blogrss-timing-equaliser"), bcryptCost)

func validatePassword(password string) error {
	if len(password) < minPasswordLength {
		return fmt.Errorf("password must be at least %d characters", minPasswordLength)
	}
	if len(password) > maxPasswordBytes {
		return fmt.Errorf("password must be at most %d bytes", maxPasswordBytes)
	}
	return nil
}

func normalizeEmail(email string) string {
	return strings.ToLower(strings.TrimSpace(email))
}

// issueAccessToken signs a short-lived JWT whose subject is the user's id.
func (apiCfg *apiConfig) issueAccessToken(userID uuid.UUID) (string, error) {
	now := time.Now()
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.RegisteredClaims{
		Issuer:    jwtIssuer,
		Subject:   userID.String(),
		IssuedAt:  jwt.NewNumericDate(now),
		ExpiresAt: jwt.NewNumericDate(now.Add(accessTokenTTL)),
	})
	return token.SignedString(apiCfg.JWTSecret)
}

func (apiCfg *apiConfig) parseAccessToken(raw string) (uuid.UUID, error) {
	claims := &jwt.RegisteredClaims{}
	_, err := jwt.ParseWithClaims(raw, claims, func(t *jwt.Token) (any, error) {
		return apiCfg.JWTSecret, nil
	},
		jwt.WithValidMethods([]string{jwt.SigningMethodHS256.Alg()}),
		jwt.WithIssuer(jwtIssuer),
		jwt.WithExpirationRequired(),
	)
	if err != nil {
		return uuid.Nil, errInvalidToken
	}
	id, err := uuid.Parse(claims.Subject)
	if err != nil {
		return uuid.Nil, errInvalidToken
	}
	return id, nil
}

// newRefreshToken returns a random opaque token and the hash that is stored.
func newRefreshToken() (raw, hash string, err error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", "", err
	}
	raw = base64.RawURLEncoding.EncodeToString(b)
	return raw, hashToken(raw), nil
}

func hashToken(raw string) string {
	sum := sha256.Sum256([]byte(raw))
	return hex.EncodeToString(sum[:])
}

// startSession issues an access token and a refresh token in the given
// family (a new one at login) and sets both cookies.
func (apiCfg *apiConfig) startSession(ctx context.Context, w http.ResponseWriter, r *http.Request, userID, familyID uuid.UUID) error {
	access, err := apiCfg.issueAccessToken(userID)
	if err != nil {
		return err
	}
	raw, hash, err := newRefreshToken()
	if err != nil {
		return err
	}
	expires := time.Now().Add(refreshTokenTTL)
	err = apiCfg.DB.CreateRefreshToken(ctx, database.CreateRefreshTokenParams{
		ID:        uuid.New(),
		UserID:    userID,
		FamilyID:  familyID,
		TokenHash: hash,
		ExpiresAt: expires,
		UserAgent: truncateString(r.UserAgent(), 255),
	})
	if err != nil {
		return err
	}
	apiCfg.setCookie(w, accessCookieName, access, accessCookiePath, accessTokenTTL)
	apiCfg.setCookie(w, refreshCookieName, raw, refreshCookiePath, refreshTokenTTL)
	return nil
}

func (apiCfg *apiConfig) clearSession(w http.ResponseWriter) {
	apiCfg.setCookie(w, accessCookieName, "", accessCookiePath, -1)
	apiCfg.setCookie(w, refreshCookieName, "", refreshCookiePath, -1)
}

// setCookie sets an httpOnly, SameSite=Lax cookie. A negative maxAge deletes it.
func (apiCfg *apiConfig) setCookie(w http.ResponseWriter, name, value, path string, maxAge time.Duration) {
	seconds := int(maxAge / time.Second)
	if maxAge < 0 {
		seconds = -1
	}
	http.SetCookie(w, &http.Cookie{
		Name:     name,
		Value:    value,
		Path:     path,
		MaxAge:   seconds,
		HttpOnly: true,
		Secure:   apiCfg.SecureCookies,
		SameSite: http.SameSiteLaxMode,
	})
}

// accessTokenFromRequest reads the access token from its cookie, or from an
// "Authorization: Bearer" header for clients that are not browsers.
func accessTokenFromRequest(r *http.Request) (string, error) {
	if c, err := r.Cookie(accessCookieName); err == nil && c.Value != "" {
		return c.Value, nil
	}
	scheme, token, ok := strings.Cut(r.Header.Get("Authorization"), " ")
	if ok && strings.EqualFold(scheme, "Bearer") && token != "" {
		return token, nil
	}
	return "", errors.New("no session")
}

func truncateString(s string, n int) string {
	if len(s) <= n {
		return s
	}
	return s[:n]
}
