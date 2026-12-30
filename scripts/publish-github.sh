#!/usr/bin/env bash
# Wysyła publiczną kopię na GitHuba: bez grafik makiety i z adresem noreply zamiast prywatnego e-maila.
# Użycie: scripts/publish-github.sh main | android | test | v0.1.0 | web-v0.1.0   (test i v* uruchamiają build Apple TV, web-v* obraz strony)
set -euo pipefail
target="${1:?podaj main, test albo numer wersji, np. v0.1.0}"
remote="${GITHUB_REMOTE:-git@github.com:brynchess/kindajellyfin.git}"
login="$(sed -E 's#.*[:/]([^/]+)/[^/]+$#\1#' <<<"$remote")"
repo="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
[ -z "$(git -C "$repo" status --porcelain)" ] || { echo "Najpierw zatwierdź zmiany." >&2; exit 1; }

tmp="$(mktemp -d)"
git clone -q --no-local --single-branch "$repo" "$tmp/public"
cd "$tmp/public"
# Tylko stara kopia zawiera historię sprzed pierwszego publicznego commita.
legacy=1dbb2a92d3b78cd5b4d6b075e8bfdfdc6d088fb9
if git cat-file -e "$legacy" 2>/dev/null && git merge-base --is-ancestor "$legacy" HEAD; then
  git replace --graft "$legacy"
elif ! git merge-base --is-ancestor a563b748d01441bcc598a389629ad09e2e1d6aee HEAD; then
  echo "Nieznana historia repozytorium, przerywam." >&2
  exit 1
fi
mail="$login@users.noreply.github.com"
# Ta sama historia daje zawsze te same skróty commitów, więc kolejne wysyłki są zwykłym dopisaniem.
FILTER_BRANCH_SQUELCH_WARNING=1 git filter-branch -f \
  --env-filter "export GIT_AUTHOR_NAME='$login' GIT_COMMITTER_NAME='$login' GIT_AUTHOR_EMAIL='$mail' GIT_COMMITTER_EMAIL='$mail'" \
  --index-filter 'git rm -r -q --cached --ignore-unmatch mockup/public' -- HEAD >/dev/null

if git log --format='%ae %ce' | tr ' ' '\n' | grep -vqx "$mail"; then echo "W historii został inny e-mail, przerywam." >&2; exit 1; fi
if [ -n "$(git log --format= --name-only -- mockup/public)" ]; then echo "W historii zostały grafiki, przerywam." >&2; exit 1; fi

case "$target" in
  android)
    # Tymczasowy tag wskazuje bezpośrednio na plik APK, bez commita z binariami.
    read -r digest name < .github/android-tv.sha256
    [[ "$name" =~ ^kindajellyfin-android-tv-[0-9]+\.[0-9]+\.[0-9]+\.apk$ ]]
    apk="$repo/apps/tv/build/kindajellyfin-android-tv.apk"
    [[ "$(sha256sum "$apk" | cut -d' ' -f1)" == "$digest" ]]
    blob="$(git hash-object -w "$apk")"
    git push "$remote" "$blob:refs/tags/apk-transfer-$digest"
    git push "$remote" HEAD:refs/heads/main
    ;;
  main) git push "$remote" HEAD:refs/heads/main ;;
  test) git push "$remote" HEAD:refs/heads/main && git push -f "$remote" HEAD:refs/heads/tvos-test ;;
  v*|web-v*) git push "$remote" HEAD:refs/heads/main && git push "$remote" "HEAD:refs/tags/$target" ;;
  check) git log --stat --format='%h %an <%ae> %s' | head -80 ;;
  *) echo "Nieznany cel: $target" >&2; exit 1 ;;
esac
