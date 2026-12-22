#!/usr/bin/env bash
set -euo pipefail
project_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$project_dir"
if [[ -e .env ]]; then
    echo '.env already exists; leaving it unchanged.'
    exit 0
fi
umask 077
cp .env.example .env
echo 'Created .env. This stateless API does not require database or authentication secrets.'
