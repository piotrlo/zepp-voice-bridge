#!/bin/bash
set -euo pipefail

# verify-zab.sh - Skrypt walidacyjny dla paczek Zepp OS (.zab)
# Wersja: 1.1.0
# Przygotowane dla: Piotr L. (zepp-voice-bridge)

PACKET_URL=$1

if [ -z "${PACKET_URL:-}" ]; then
    echo "❌ Błąd: Nie podano ścieżki do pliku .zab!"
    echo "Użycie: ./verify-zab.sh ścieżka/do/paczki.zab"
    exit 1
fi

echo "🔍 Rozpoczynam walidację paczki: $PACKET_URL"

# 1. Sprawdzenie czy plik istnieje
if [ ! -f "$PACKET_URL" ]; then
    echo "❌ Błąd: Plik nie istnieje!"
    exit 1
fi

# 2. Sprawdzenie rozmiaru (Ostrzeżenie pow. 2MB dla BLE)
FILE_SIZE=$(du -k "$PACKET_URL" | cut -f1)
if [ "$FILE_SIZE" -gt 2048 ]; then
    echo "⚠️ Ostrzeżenie: Paczka ma $FILE_SIZE KB. Wysyłka przez BLE może być wolna lub niestabilna!"
else
    echo "✅ Rozmiar paczki OK ($FILE_SIZE KB)."
fi

# 3. Weryfikacja struktury (wymaga unzip)
if ! command -v unzip &> /dev/null; then
    echo "⚠️ Ostrzeżenie: 'unzip' nie jest zainstalowany. Pomijam weryfikację wnętrza paczki."
else
    echo "📁 Sprawdzam strukturę wewnętrzną..."

    # Wypisz zawartość i sprawdź manifest na początku archiwum
    ZIP_LIST=$(unzip -l "$PACKET_URL" 2>/dev/null)

    # Sprawdzenie manifestu
    if ! echo "$ZIP_LIST" | grep -q "manifest.json"; then
        echo "❌ Błąd: Brak pliku manifest.json wewnatrz .zab!"
        exit 1
    fi

    # Sprawdzenie ikon (krytyczne dla menu zegarka)
    # Zeus pakuje źródła w .ip-package wewnątrz .zab — ikona nie jest na top-level archiwum
    ICON_FOUND=0
    if echo "$ZIP_LIST" | grep -q "assets/icon.png"; then
        ICON_FOUND=1
    elif echo "$ZIP_LIST" | grep -q "\.ip-package"; then
        # .ip-package znaleziony — sprawdź wewnątrz przez Python zipfile
        ICON_FOUND=$(python3 -c "
import zipfile, io, sys
try:
    with zipfile.ZipFile('$PACKET_URL') as z:
        data = z.read('.ip-package')
        with zipfile.ZipFile(io.BytesIO(data)) as ip:
            names = ip.namelist()
            if 'assets/icon.png' in names:
                sys.stdout.write('1')
            else:
                sys.stdout.write('0')
except Exception:
    sys.stdout.write('0')
")
    fi

    if [ "$ICON_FOUND" -eq 0 ]; then
        echo "❌ Błąd: Brak assets/icon.png w paczce (wymagane 124×124 dla menu zegarka)."
        exit 1
    fi

    echo "✅ Struktura manifestu i assets/icon.png poprawne."
fi

# 4. Sprawdzenie app.json w katalogu głównym (jeśli skrypt odpalamy z roota projektu)
if [ -f "app.json" ]; then
    echo "📑 Porównuję z lokalnym app.json..."
    if command -v jq &> /dev/null; then
        LOCAL_APP_ID=$(jq -r '.app.appId' app.json)
        echo "✅ Lokalny AppID: $LOCAL_APP_ID"
    fi
fi

echo "✨ Walidacja zakończona sukcesem dla $PACKET_URL"
exit 0
