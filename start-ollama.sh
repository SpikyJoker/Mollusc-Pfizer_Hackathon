#!/bin/sh
set -eu

ollama serve &
server_pid=$!
cleanup() {
    kill "$server_pid" 2>/dev/null || true
    wait "$server_pid" 2>/dev/null || true
}
trap cleanup EXIT
trap 'exit 0' INT TERM

until OLLAMA_HOST=http://127.0.0.1:11434 ollama list >/dev/null 2>&1; do
    if ! kill -0 "$server_pid" 2>/dev/null; then
        wait "$server_pid"
        exit 1
    fi
    sleep 1
done

model="${OLLAMA_MODEL:-mistral}"
if ! OLLAMA_HOST=http://127.0.0.1:11434 ollama show "$model" >/dev/null 2>&1; then
    OLLAMA_HOST=http://127.0.0.1:11434 ollama pull "$model"
fi
wait "$server_pid"
