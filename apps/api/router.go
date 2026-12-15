package main

import (
	"net/http"
	"time"

	"github.com/go-chi/chi"
	"github.com/go-chi/chi/middleware"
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
	v1Router.Post("/auth/logout", apiCfg.handlerLogout)

	v1Router.Get("/me", apiCfg.middleware(apiCfg.handlerGetUser))

	v1Router.Get("/subscriptions", apiCfg.middleware(apiCfg.handlerListSubscriptions))
	v1Router.Post("/subscriptions", apiCfg.middleware(apiCfg.handlerCreateSubscription))
	v1Router.Patch("/subscriptions/{subscriptionId}", apiCfg.middleware(apiCfg.handlerUpdateSubscription))
	v1Router.Delete("/subscriptions/{subscriptionId}", apiCfg.middleware(apiCfg.handlerDeleteSubscription))

	v1Router.Get("/folders", apiCfg.middleware(apiCfg.handlerListFolders))
	v1Router.Post("/folders", apiCfg.middleware(apiCfg.handlerCreateFolder))
	v1Router.Patch("/folders/{folderId}", apiCfg.middleware(apiCfg.handlerRenameFolder))
	v1Router.Delete("/folders/{folderId}", apiCfg.middleware(apiCfg.handlerDeleteFolder))

	v1Router.Get("/posts", apiCfg.middleware(apiCfg.handlerListPosts))
	v1Router.Post("/posts/mark-read", apiCfg.middleware(apiCfg.handlerMarkRead))
	v1Router.Get("/posts/{postId}", apiCfg.middleware(apiCfg.handlerGetPost))
	v1Router.Put("/posts/{postId}/read", apiCfg.middleware(apiCfg.handlerSetPostState("read", true)))
	v1Router.Delete("/posts/{postId}/read", apiCfg.middleware(apiCfg.handlerSetPostState("read", false)))
	v1Router.Put("/posts/{postId}/saved", apiCfg.middleware(apiCfg.handlerSetPostState("saved", true)))
	v1Router.Delete("/posts/{postId}/saved", apiCfg.middleware(apiCfg.handlerSetPostState("saved", false)))
	v1Router.Post("/posts/{postId}/full-content", apiCfg.middleware(apiCfg.handlerLoadFullContent))

	v1Router.Get("/opml", apiCfg.middleware(apiCfg.handlerExportOPML))
	v1Router.Post("/opml", apiCfg.middleware(apiCfg.handlerImportOPML))

	router.Mount("/api/v1", v1Router)
	return router
}
