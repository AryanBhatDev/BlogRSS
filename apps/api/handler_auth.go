package main

import (
	"database/sql"
	"errors"
	"fmt"
	"net/http"
	"net/mail"
	"strings"
	"time"

	"github.com/AryanBhatDev/blogrss/apps/api/internal/database"
	"github.com/google/uuid"
	"github.com/lib/pq"
)

func (apiCfg *apiConfig) handlerRegister(w http.ResponseWriter, r *http.Request) {
	type parameters struct {
		Name     string `json:"name"`
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	params := parameters{}
	if err := decodeJSON(r, &params); err != nil {
		respondWithError(w, 400, err.Error())
		return
	}

	name := strings.TrimSpace(params.Name)
	email := normalizeEmail(params.Email)
	if name == "" {
		respondWithError(w, 422, "Name is required")
		return
	}
	if _, err := mail.ParseAddress(email); err != nil || !strings.Contains(email, "@") {
		respondWithError(w, 422, "Email address is not valid")
		return
	}
	if err := validatePassword(params.Password); err != nil {
		respondWithError(w, 422, capitalize(err.Error()))
		return
	}

	hash, err := hashPassword(params.Password)
	if err != nil {
		respondWithError(w, 500, fmt.Sprintf("Error while hashing password: %v", err))
		return
	}

	user, err := apiCfg.DB.CreateUser(r.Context(), database.CreateUserParams{
		ID:           uuid.New(),
		Name:         name,
		Email:        email,
		PasswordHash: hash,
	})
	if err != nil {
		var pqErr *pq.Error
		if errors.As(err, &pqErr) && pqErr.Code == "23505" {
			respondWithError(w, 409, "An account with this email already exists")
			return
		}
		respondWithError(w, 500, fmt.Sprintf("Error while creating user: %v", err))
		return
	}

	if err := apiCfg.startSession(r.Context(), w, r, user.ID, uuid.New()); err != nil {
		respondWithError(w, 500, fmt.Sprintf("Error while starting session: %v", err))
		return
	}
	respondWithJson(w, 201, databaseUserToUser(user))
}

func (apiCfg *apiConfig) handlerLogin(w http.ResponseWriter, r *http.Request) {
	type parameters struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	params := parameters{}
	if err := decodeJSON(r, &params); err != nil {
		respondWithError(w, 400, err.Error())
		return
	}

	user, err := apiCfg.DB.GetUserByEmail(r.Context(), normalizeEmail(params.Email))
	if err != nil {
		if !errors.Is(err, sql.ErrNoRows) {
			respondWithError(w, 500, fmt.Sprintf("Error while looking up user: %v", err))
			return
		}
		checkPassword(string(dummyHash), params.Password)
		respondWithError(w, 401, capitalize(errInvalidCredentials.Error()))
		return
	}
	if !checkPassword(user.PasswordHash, params.Password) {
		respondWithError(w, 401, capitalize(errInvalidCredentials.Error()))
		return
	}

	if err := apiCfg.startSession(r.Context(), w, r, user.ID, uuid.New()); err != nil {
		respondWithError(w, 500, fmt.Sprintf("Error while starting session: %v", err))
		return
	}
	respondWithJson(w, 200, databaseUserToUser(user))
}

// handlerRefresh swaps a refresh token for a new pair. Each refresh token
// works once: presenting one that was already used means it was copied, so
// every session descended from the same login is revoked.
func (apiCfg *apiConfig) handlerRefresh(w http.ResponseWriter, r *http.Request) {
	cookie, err := r.Cookie(refreshCookieName)
	if err != nil || cookie.Value == "" {
		respondWithError(w, 401, "Not signed in")
		return
	}

	stored, err := apiCfg.DB.GetRefreshToken(r.Context(), hashToken(cookie.Value))
	if err != nil {
		apiCfg.clearSession(w)
		respondWithError(w, 401, capitalize(errInvalidToken.Error()))
		return
	}

	if stored.RevokedAt.Valid {
		_ = apiCfg.DB.RevokeRefreshTokenFamily(r.Context(), stored.FamilyID)
		apiCfg.clearSession(w)
		respondWithError(w, 401, capitalize(errInvalidToken.Error()))
		return
	}
	if time.Now().After(stored.ExpiresAt) {
		apiCfg.clearSession(w)
		respondWithError(w, 401, capitalize(errInvalidToken.Error()))
		return
	}

	revoked, err := apiCfg.DB.RevokeRefreshToken(r.Context(), stored.ID)
	if err != nil {
		respondWithError(w, 500, fmt.Sprintf("Error while rotating session: %v", err))
		return
	}
	if revoked == 0 {
		// Another request rotated this token a moment ago.
		_ = apiCfg.DB.RevokeRefreshTokenFamily(r.Context(), stored.FamilyID)
		apiCfg.clearSession(w)
		respondWithError(w, 401, capitalize(errInvalidToken.Error()))
		return
	}

	user, err := apiCfg.DB.GetUserByID(r.Context(), stored.UserID)
	if err != nil {
		apiCfg.clearSession(w)
		respondWithError(w, 401, capitalize(errInvalidToken.Error()))
		return
	}

	if err := apiCfg.startSession(r.Context(), w, r, user.ID, stored.FamilyID); err != nil {
		respondWithError(w, 500, fmt.Sprintf("Error while starting session: %v", err))
		return
	}
	respondWithJson(w, 200, databaseUserToUser(user))
}

func (apiCfg *apiConfig) handlerLogout(w http.ResponseWriter, r *http.Request) {
	if cookie, err := r.Cookie(refreshCookieName); err == nil && cookie.Value != "" {
		if stored, err := apiCfg.DB.GetRefreshToken(r.Context(), hashToken(cookie.Value)); err == nil {
			_ = apiCfg.DB.RevokeRefreshTokenFamily(r.Context(), stored.FamilyID)
		}
	}
	apiCfg.clearSession(w)
	w.WriteHeader(http.StatusNoContent)
}

func (apiCfg *apiConfig) handlerGetUser(w http.ResponseWriter, r *http.Request, user database.User) {
	respondWithJson(w, 200, databaseUserToUser(user))
}

func capitalize(s string) string {
	if s == "" {
		return s
	}
	return strings.ToUpper(s[:1]) + s[1:]
}
