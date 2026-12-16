package main

import (
	"errors"
	"fmt"
	"net/http"
	"strings"

	"github.com/AryanBhatDev/blogrss/apps/api/internal/database"
	"github.com/AryanBhatDev/blogrss/apps/api/internal/requests"
	"github.com/google/uuid"
	"github.com/lib/pq"
)

func (apiCfg *apiConfig) handlerListFolders(w http.ResponseWriter, r *http.Request, user database.User) {
	rows, err := apiCfg.DB.ListFolders(r.Context(), user.ID)
	if err != nil {
		respondWithError(w, 500, fmt.Sprintf("Couldn't get folders: %v", err))
		return
	}
	folders := []Folder{}
	for _, f := range rows {
		folders = append(folders, databaseFolderToFolder(f))
	}
	respondWithJson(w, 200, folders)
}

func (apiCfg *apiConfig) handlerCreateFolder(w http.ResponseWriter, r *http.Request, user database.User) {
	name, ok := folderNameFromBody(w, r)
	if !ok {
		return
	}
	f, err := apiCfg.DB.CreateFolder(r.Context(), database.CreateFolderParams{ID: uuid.New(), UserID: user.ID, Name: name})
	if err != nil {
		respondFolderError(w, err)
		return
	}
	respondWithJson(w, 201, databaseFolderToFolder(f))
}

func (apiCfg *apiConfig) handlerRenameFolder(w http.ResponseWriter, r *http.Request, user database.User) {
	id, ok := urlUUID(w, r, "folderId")
	if !ok {
		return
	}
	name, ok := folderNameFromBody(w, r)
	if !ok {
		return
	}
	f, err := apiCfg.DB.RenameFolder(r.Context(), database.RenameFolderParams{ID: id, UserID: user.ID, Name: name})
	if err != nil {
		respondFolderError(w, err)
		return
	}
	respondWithJson(w, 200, databaseFolderToFolder(f))
}

// handlerDeleteFolder deletes a folder; its subscriptions move to the top level.
func (apiCfg *apiConfig) handlerDeleteFolder(w http.ResponseWriter, r *http.Request, user database.User) {
	id, ok := urlUUID(w, r, "folderId")
	if !ok {
		return
	}
	n, err := apiCfg.DB.DeleteFolder(r.Context(), database.DeleteFolderParams{ID: id, UserID: user.ID})
	if err != nil {
		respondWithError(w, 500, fmt.Sprintf("Couldn't delete folder: %v", err))
		return
	}
	if n == 0 {
		respondWithError(w, 404, "Folder not found")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func folderNameFromBody(w http.ResponseWriter, r *http.Request) (string, bool) {
	params := requests.FolderRequest{}
	if err := decodeJSON(r, &params); err != nil {
		respondWithError(w, 400, err.Error())
		return "", false
	}
	name := strings.TrimSpace(params.Name)
	if name == "" || len(name) > 100 {
		respondWithError(w, 422, "Folder name must be 1 to 100 characters")
		return "", false
	}
	return name, true
}

func respondFolderError(w http.ResponseWriter, err error) {
	var pqErr *pq.Error
	if errors.As(err, &pqErr) && pqErr.Code == "23505" {
		respondWithError(w, 409, "You already have a folder with that name")
		return
	}
	respondNotFoundOr500(w, err, "Folder")
}
