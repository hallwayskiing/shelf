#!/usr/bin/env bash
# Fetches the raw files into data/raw and checks them against scripts/raw.sha256.
set -euo pipefail
scripts=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$scripts/../data/raw"
cd "$scripts/../data/raw"
esci=https://github.com/amazon-science/esci-data/raw/main/shopping_queries_dataset
amazon=https://huggingface.co/datasets/McAuley-Lab/Amazon-Reviews-2023/resolve/main/raw/meta_categories
while read -r _ file; do
  case $file in meta_*) url=$amazon/$file ;; *) url=$esci/$file ;; esac
  echo "$url"
  echo "  output = \"$file\""
done < "$scripts/raw.sha256" | sed '/^http/s/.*/url = "&"/' |
  curl --config - --location --fail --silent --show-error --retry 3 --continue-at - --parallel --parallel-max 4
sha256sum --check "$scripts/raw.sha256"
