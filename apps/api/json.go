package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
)

const maxJSONBody = 1 << 20 // 1 MB

func respondWithJson(w http.ResponseWriter, code int, payload interface{}) {
	data, err := json.Marshal(payload)

	if err != nil {
		log.Println("Failed to marshal response: ", payload)
		w.WriteHeader(500)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	w.Write(data)
}

func respondWithError(w http.ResponseWriter, code int, msg string) {
	if code > 499 {
		log.Println("Responding with err", msg)
		msg = "Something went wrong on our side"
	}
	msg = capitalize(msg)
	type errResponse struct {
		Error string `json:"error"`
	}
	respondWithJson(w, code, errResponse{
		Error: msg,
	})
}

// respondWithFieldError is a 4xx about one field of the request body, which
// the web app shows next to that field's input.
func respondWithFieldError(w http.ResponseWriter, code int, field, msg string) {
	respondWithJson(w, code, struct {
		Error string `json:"error"`
		Field string `json:"field"`
	}{capitalize(msg), field})
}

// decodeJSON reads a JSON body of at most 1 MB into dst, rejecting unknown fields.
func decodeJSON(r *http.Request, dst any) error {
	decoder := json.NewDecoder(io.LimitReader(r.Body, maxJSONBody))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(dst); err != nil {
		if errors.Is(err, io.EOF) {
			return errors.New("request body is empty")
		}
		return fmt.Errorf("error while decoding: %v", err)
	}
	return nil
}
