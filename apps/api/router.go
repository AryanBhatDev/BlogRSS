package main

import (
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
)

// newRouter builds the HTTP API. In production nginx serves it on the same
// origin as the web app under /api, so there is no CORS configuration.
func newRouter(apiCfg *apiConfig) http.Handler {
	router := chi.NewRouter()
	router.Use(middleware.Recoverer)
	router.Use(middleware.Timeout(60 * time.Second))

	authLimiter := newIPRateLimiter(6*time.Second, 10, apiCfg.TrustedProxies, apiCfg.Now)

	v1Router := chi.NewRouter()

	v1Router.Get("/ready", handlerReadiness)

	// Only the endpoints that check a password are rate limited; refresh is
	// called by every open tab and must not lock a user out.
	v1Router.Group(func(r chi.Router) {
		r.Use(authLimiter.handler)
		r.Post("/auth/register", apiCfg.handlerRegister)
		r.Post("/auth/login", apiCfg.handlerLogin)
	})
	v1Router.Post("/auth/refresh", apiCfg.handlerRefresh)

	// Everything past signing in and refreshing needs the CSRF token to write.
	v1Router.Group(func(r chi.Router) {
		r.Use(requireCSRFToken)

		r.Post("/auth/logout", apiCfg.handlerLogout)

		r.Get("/me", apiCfg.middleware(apiCfg.handlerGetUser))

		r.Get("/subscriptions", apiCfg.middleware(apiCfg.handlerListSubscriptions))
		r.Post("/subscriptions", apiCfg.middleware(apiCfg.handlerCreateSubscription))
		r.Patch("/subscriptions/{subscriptionId}", apiCfg.middleware(apiCfg.handlerUpdateSubscription))
		r.Delete("/subscriptions/{subscriptionId}", apiCfg.middleware(apiCfg.handlerDeleteSubscription))

		r.Get("/folders", apiCfg.middleware(apiCfg.handlerListFolders))
		r.Post("/folders", apiCfg.middleware(apiCfg.handlerCreateFolder))
		r.Patch("/folders/{folderId}", apiCfg.middleware(apiCfg.handlerRenameFolder))
		r.Delete("/folders/{folderId}", apiCfg.middleware(apiCfg.handlerDeleteFolder))

		r.Get("/posts", apiCfg.middleware(apiCfg.handlerListPosts))
		r.Post("/posts/mark-read", apiCfg.middleware(apiCfg.handlerMarkRead))
		r.Get("/posts/{postId}", apiCfg.middleware(apiCfg.handlerGetPost))
		r.Put("/posts/{postId}/read", apiCfg.middleware(apiCfg.handlerSetPostState("read", true)))
		r.Delete("/posts/{postId}/read", apiCfg.middleware(apiCfg.handlerSetPostState("read", false)))
		r.Put("/posts/{postId}/saved", apiCfg.middleware(apiCfg.handlerSetPostState("saved", true)))
		r.Delete("/posts/{postId}/saved", apiCfg.middleware(apiCfg.handlerSetPostState("saved", false)))
		r.Post("/posts/{postId}/full-content", apiCfg.middleware(apiCfg.handlerLoadFullContent))

		r.Get("/opml", apiCfg.middleware(apiCfg.handlerExportOPML))
		r.Post("/opml", apiCfg.middleware(apiCfg.handlerImportOPML))
	})

	router.Mount("/api/v1", v1Router)
	return router
}
