#!/usr/bin/env bash
# Sync dist/ to the S3 bucket named in .env. Does not create the bucket or configure CloudFront.
# Upload dist/ to the private S3 bucket named in .env.
# Hashed files under assets/ are cached for a year. index.html is uploaded
# with no-cache only after those files exist, so a refresh loads HTML that
# points at the new build. Old hashed objects are removed after that.

set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
env_file="$root/.env"
dist="$root/dist"

if [[ ! -f "$env_file" ]]; then
  echo "Missing .env. Copy .env.example to .env and set S3_BUCKET and AWS_PROFILE." >&2
  exit 1
fi

bucket=""
profile=""

# Read .env as data. `source` would execute the file as shell.
# The `||` still accepts a last line that has no trailing newline.
while IFS= read -r line || [[ -n "$line" ]]; do
  line="${line%$'\r'}"
  case "$line" in
    S3_BUCKET=*) bucket="${line#S3_BUCKET=}" ;;
    AWS_PROFILE=*) profile="${line#AWS_PROFILE=}" ;;
  esac
done < "$env_file"

require_token() {
  local name="$1"
  local value="$2"
  if [[ -z "$value" ]]; then
    echo "$name is missing in .env" >&2
    exit 1
  fi
  if [[ "$value" =~ [[:space:]] ]]; then
    echo "$name in .env must not contain whitespace" >&2
    exit 1
  fi
}

require_token "S3_BUCKET" "$bucket"
require_token "AWS_PROFILE" "$profile"

if [[ ! "$bucket" =~ ^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$ ]]; then
  echo "S3_BUCKET is not a valid bucket name: $bucket" >&2
  exit 1
fi

if [[ ! -f "$dist/index.html" ]]; then
  echo "dist/index.html not found. Run npm run build first." >&2
  exit 1
fi
if [[ ! -d "$dist/assets" ]]; then
  echo "dist/assets not found. Run npm run build first." >&2
  exit 1
fi
if [[ ! -d "$dist/pdfjs" ]]; then
  echo "dist/pdfjs not found. Run npm run build first." >&2
  exit 1
fi

if ! command -v aws >/dev/null 2>&1; then
  echo "AWS CLI is not installed." >&2
  exit 1
fi

aws=(aws --profile "$profile")

if ! "${aws[@]}" s3api head-bucket --bucket "$bucket"; then
  echo "Cannot access s3://${bucket} with AWS profile ${profile}." >&2
  exit 1
fi

echo "Uploading dist/ to s3://${bucket}"

# The PDF.js worker is an .mjs module. Browsers reject it unless the
# object content type is JavaScript.
upload_workers() {
  while IFS= read -r -d '' file; do
    rel="${file#"$dist/assets/"}"
    "${aws[@]}" s3 cp "$file" "s3://${bucket}/assets/${rel}" \
      --cache-control "public,max-age=31536000,immutable" \
      --content-type "text/javascript"
  done < <(find "$dist/assets" -type f -name '*.mjs' -print0)
}

# New hashed files must exist before index.html points at them.
# Note that we are not deleting the old files here. We'll do that later.
"${aws[@]}" s3 sync "$dist/assets" "s3://${bucket}/assets" \
  --cache-control "public,max-age=31536000,immutable"
upload_workers

"${aws[@]}" s3 sync "$dist/pdfjs" "s3://${bucket}/pdfjs" \
  --cache-control "public,max-age=86400" \
  --delete

for file in "$dist"/*; do
  [[ -f "$file" ]] || continue
  base="$(basename "$file")"
  [[ "$base" == "index.html" ]] && continue
  if [[ "$base" == *.svg ]]; then
    "${aws[@]}" s3 cp "$file" "s3://${bucket}/${base}" \
      --cache-control "public,max-age=86400" \
      --content-type "image/svg+xml"
  else
    "${aws[@]}" s3 cp "$file" "s3://${bucket}/${base}" \
      --cache-control "public,max-age=86400"
  fi
done

"${aws[@]}" s3 cp "$dist/index.html" "s3://${bucket}/index.html" \
  --cache-control "no-cache" \
  --content-type "text/html; charset=utf-8"

# Drop hashed files from the previous build now that the new HTML is live.
# Sync does not refresh content type on an unchanged object, so set the
# worker type again in case this pass re-uploaded the .mjs file.
"${aws[@]}" s3 sync "$dist/assets" "s3://${bucket}/assets" \
  --cache-control "public,max-age=31536000,immutable" \
  --delete
upload_workers

echo "Uploaded dist/ to s3://${bucket}"
