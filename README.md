# Zakupy Firmowe — Aplikacja PWA do rozliczania zakupów

Prosta aplikacja mobilna (PWA) dla pracownika / kierownika firmy wykonawczej, który robi zakupy na firmę z prywatnych pieniędzy i okresowo rozlicza się ze zwrotu gotówki.

## Funkcje

- **Kalendarz zakupów** — kliknięcie w dowolny dzień otwiera okno dodawania zakupu (nr FV/paragonu, co kupiono, ilość, cena netto i brutto, szybkie przeliczanie VAT 23% / 8% / 0%).
- **Podsumowanie na żywo** — zawsze widoczna kwota **Do zwrotu z firmy** obejmująca wyłącznie nierozliczone dokumenty.
- **Rozliczanie nierozliczonych** — lista nierozliczonych faktur i paragonów z możliwością zaznaczenia wybranych dokumentów i potwierdzenia otrzymania gotówki.
- **Historia rozliczeń** — rozliczone faktury zostają w historii, ale nie są już brane pod uwagę w kolejnych rozliczeniach.
- **Eksport CSV i PDF** — gotowe zestawienia do Excela (UTF-8) oraz widok do druku / zapisu jako PDF.
- **Praca offline i kopia zapasowa** — dane zapisywane lokalnie w pamięci telefonu (`localStorage`) z możliwością eksportu/importu pliku JSON.

## Uruchomienie lokalne

```bash
npm install
npm run dev -- --host
```

## Budowanie produkcyjne

```bash
npm run build
```

## Publikacja na telefonie (GitHub Pages)

Repozytorium zawiera gotowy workflow `.github/workflows/deploy.yml`:
1. W ustawieniach repozytorium na GitHubie przejdź do **Settings → Pages**.
2. Jako **Source** wybierz **GitHub Actions**.
3. Po wypchnięciu na gałąź `main` aplikacja opublikuje się automatycznie pod adresem `https://<twoj-login>.github.io/<nazwa-repo>/`.
4. Otwórz adres na telefonie (Chrome na Androidzie lub Safari na iPhonie) i wybierz **Dodaj do ekranu głównego**.
