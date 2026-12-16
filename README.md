# Közösségi programok – backend

NestJS 12 REST API MySQL/MariaDB adatbázissal, Prisma 7 ORM-mel. Az alkalmazás a programokat, felhasználókat, jelentkezéseket és mentett programokat kezeli. Az útvonalak `/api` prefixet használnak.

## Indítás Laragonnal

1. Indítsd el Laragonban a MySQL szolgáltatást.
2. Hozz létre egy `kozossegi_programok` nevű adatbázist (phpMyAdminban vagy HeidiSQL-ben, `utf8mb4` karakterkészlettel).
3. Másold le a `.env.example` fájlt `.env` néven, és állítsd be a Laragon MySQL kapcsolati adatait. Helyi Laragon alapbeállításoknál általában `127.0.0.1:3306`, `root` felhasználó és üres jelszó használatos.
4. Futtasd: `npm install`, majd `npm run db:migrate -- --name init` és `npm run db:seed`.
5. Indítsd fejlesztői módban: `npm run start:dev`.

Az API alapértelmezett címe `http://localhost:3000/api`. Az adatbázis-migráció létrehozza a táblákat. A Prisma kliens generálása külön is futtatható: `npm run db:generate`.

A seedelés négy minta programot, a szervezői fiókot és 20 résztvevői fiókot hoz létre. Újrafuttatható, a programok és demo jelentkezések nem duplikálódnak.

## Használat másik gépről (helyi hálózat)

A chat csak akkor közös, ha mindenki ugyanazt a futó API-t és adatbázist használja. Ne indítsatok külön backend példányt külön, saját adatbázissal, mert akkor az üzenetek nem lesznek közösek. Fejlesztéshez az egyik számítógép legyen a szerver:

1. A szervergépen fusson a Laragon MySQL és az API (`npm run start:dev`). Az API alapértelmezésben `0.0.0.0:3000` címen figyel, a MySQL maradjon a szervergépen `127.0.0.1` címen.
2. A szervergépen futtasd a `ipconfig` parancsot, és keresd meg az aktív Wi-Fi/Ethernet adapter `IPv4 Address` értékét, például `192.168.1.25`.
3. Engedélyezd a Windows tűzfalon a bejövő TCP forgalmat a 3000-es portra csak a privát hálózaton.
4. A másik gépen az API címét a szervergép IP-jére állítsd, például `http://192.168.1.25:3000/api` — ne `localhost` legyen, mert az mindig az adott gépre mutat.
5. Mindkét felhasználó ugyanazon a szerveren regisztráljon/jelentkezzen be. A tokennel a chat REST útvonalai (beszélgetések és üzenetek) ugyanabba az adatbázisba írnak és onnan olvasnak.

Ez a LAN-os fejlesztői mód, és csak azonos helyi hálózaton működik. Másik helyről/internetről használathoz közösen elérhető HTTPS-es szerverre kell telepíteni az API-t és adatbázist (például hosting/VPS), majd az összes kliens ugyanannak a nyilvános API-címnek kell küldenie a kéréseket. A MySQL 3306-os portját ne tedd ki az internetre. Éles környezetben add meg a `CORS_ORIGINS` értékében a frontend pontos eredetét (például `https://programok.example.com`), és cseréld le a `JWT_SECRET`-et. A webes frontend még nincs ebben a projektben; ha később külön frontend készül, annak API-címét a fenti szerver URL-re kell konfigurálni.

Demo belépés:

- Szervező: `tamas@example.com`
- Résztvevő: `demo01@example.com`
- Jelszó mindkettőhöz: `Demo1234!` (a `.env`-ben `DEMO_PASSWORD` változóval módosítható)

> A `JWT_SECRET` értékét éles környezetben mindenképpen cseréld le hosszú, véletlenszerű titokra. A fejlesztői alapérték csak helyi használatra való.

## Fő végpontok

Minden kérés és válasz JSON. A védett útvonalak `Authorization: Bearer <accessToken>` fejlécet igényelnek. Regisztráció és belépés után a válasz `accessToken` mezője tartalmazza a 7 napig érvényes tokent.

| Módszer | Útvonal | Leírás | Auth |
|---|---|---|---|
| GET | `/api` | Állapotellenőrzés | Nem |
| POST | `/api/auth/register` | Regisztráció (`email`, `username`, `password`, opcionális `communityName`) | Nem |
| POST | `/api/auth/login` | Belépés (`email`, `password`) | Nem |
| GET | `/api/auth/me` | Bejelentkezett felhasználó | Igen |
| GET | `/api/users/me` | Saját profil és statisztikák | Igen |
| PATCH | `/api/users/me` | Saját profilkép URL beállítása/törlése (`avatarUrl`) | Igen |
| GET | `/api/users/:id` | Nyilvános profil és közelgő programjai | Nem |
| GET | `/api/users?search=név` | Felhasználó keresése név szerint | Nem |
| GET | `/api/events` | Közelgő programok; `page`, `pageSize`, `category`, `search` szűrők | Nem |
| GET | `/api/events/:id` | Program részletei | Nem |
| POST | `/api/events` | Program létrehozása | Igen |
| GET | `/api/events/categories` | Aktív programkategóriák | Nem |
| PATCH | `/api/events/:id` | Saját program módosítása | Igen |
| DELETE | `/api/events/:id` | Saját program törlése | Igen |
| POST | `/api/events/:id/join` | Jelentkezés programra | Igen |
| DELETE | `/api/events/:id/join` | Jelentkezés visszavonása | Igen |
| GET | `/api/events/mine/registrations` | Saját közelgő jelentkezések | Igen |
| POST | `/api/events/:id/bookmark` | Program mentése | Igen |
| DELETE | `/api/events/:id/bookmark` | Mentés törlése | Igen |
| GET | `/api/events/mine/bookmarks` | Mentett programok | Igen |
| GET | `/api/events/mine/reviews` | Lejárt programok még hiányzó értékelései | Igen |
| POST | `/api/events/:id/report` | Program bejelentése (`reason`) | Igen |
| POST | `/api/events/:id/reviews` | Résztvevő/szervező értékelése (`targetId`, `rating`, `comment`) | Igen |
| POST | `/api/events/:id/reviews/:targetId/skip` | Értékelés kihagyása, automatikus 5 csillag | Igen |
| GET | `/api/chat/conversations` | Saját beszélgetések | Igen |
| POST | `/api/chat/conversations` | Beszélgetés indítása (`participantId`) | Igen |
| GET | `/api/chat/conversations/:id/messages` | Üzenetek listázása (`page`, `pageSize`) | Igen |
| POST | `/api/chat/conversations/:id/messages` | Üzenet küldése (`body`) | Igen |
| GET | `/api/calendar/mine` | Saját programnaptár és Google Naptár feliratkozási link | Igen |
| GET | `/api/calendar/feed/:token.ics` | iCalendar feed Google Naptárhoz | Link birtoklása |
| GET | `/api/notifications/holidays` | Aktív ünnepi üzenetek | Nem |
| POST | `/api/feedback` | Visszajelzés küldése az adminnak (`subject`, `message`) | Igen |

Admin belépés: `admin@gmail.com` / `admin123` (fejlesztői seed fiók; a seedeléskor `ADMIN_PASSWORD`-dal cserélhető). Az admin összes útvonala Bearer tokent igényel:

| Módszer | Útvonal | Leírás |
|---|---|---|
| GET/POST | `/api/admin/categories` | Kategóriák listázása / hozzáadása |
| PATCH/DELETE | `/api/admin/categories/:id` | Kategória módosítása, aktiválása vagy csökkentése/törlése |
| GET | `/api/admin/reports` | Bejelentések listája |
| PATCH | `/api/admin/reports/:id` | Bejelentés kezelése (`status`, `adminNote`) |
| DELETE | `/api/admin/events/:id` | Program törlése |
| PATCH | `/api/admin/users/:id/ban` | Felhasználó tiltása/feloldása (`isBanned`) |
| DELETE | `/api/admin/users/:id` | Felhasználó törlése |
| GET/PATCH | `/api/admin/feedback` | Visszajelzések listázása / állapotuk módosítása |

A program értékelése csak a vége után lehetséges; résztvevő a szervezőt, a szervező pedig a résztvevőket értékelheti. A `skip` végpont automatikusan 5 csillagos értékelést rögzít az adott személyre. Az értékelések nyilvánosan megjelennek a profilokon. A tiltás azonnal érvényesül, a már kiadott token sem használható tovább.

A Google Naptár az iCalendar feed URL-t tudja felvenni (Google Naptár → Más naptárak → URL alapján). Ehhez az `API_PUBLIC_URL`-nek a Google szerverei felől is elérhető HTTPS URL-re kell mutatnia; localhost/LAN cím internetes Google-integrációhoz nem elegendő. A feed URL titkos, személyes naptárhivatkozásként kezelendő.

Az ünnepi üzeneteket a frontend a `GET /api/notifications/holidays` végpont időszakos lekérésével jelenítheti meg. A trágárságszűrő a felhasználónév, programleírás, chat és visszajelzés alapvető szövegeit ellenőrzi; ez nem helyettesít emberi moderációt.

A beszélgetés indításához küldd a másik felhasználó `participantId` értékét. A beszélgetés ID-jával kérhetők le az üzenetek, és küldhető új üzenet. Minden chat végpont csak a beszélgetés résztvevőinek engedélyezett. Az üzenetek mentődnek az adatbázisba; a kliens rendszeres lekéréssel frissítheti a chatet.

Program létrehozásakor a mezők: `title`, `description`, `imageUrl` (opcionális, jelenleg publikus URL), `category`, `startsAt`, `endsAt` (ISO 8601 dátum/idő), `location`, `capacity`, `price` (egész szám, forint; alapérték 0). A jelszó minimum 8 karakter. A program adatlapja tartalmazza a szervezőt és a jelentkezők számát.

Példa program:

```json
{
  "title": "Foci est",
  "description": "Barátságos focizás minden szinten.",
  "imageUrl": "https://example.com/foci.jpg",
  "category": "Sport & Mozgás",
  "startsAt": "2026-12-20T18:00:00.000Z",
  "endsAt": "2026-12-20T20:00:00.000Z",
  "location": "Városligeti műfüves pálya",
  "capacity": 20,
  "price": 0
}
```

A képfeltöltés még nincs bekötve: egyelőre a frontend vagy egy képtároló szolgáltatás publikus URL-jét kell az `imageUrl` mezőbe küldeni. A közösségi képnézethez hasonló webes UI később külön frontendként csatlakozhat a REST API-hoz.

A profilkép beállításához küldj `PATCH /api/users/me` kérést például `{"avatarUrl":"https://example.com/profil.jpg"}` törzzsel. Törléshez add meg `{"avatarUrl":null}` értéket. A chat üzenetei adatbázisban tárolódnak, és az üzenetküldés/lekérés REST API-n keresztül történik; valós idejű push/WebSocket még nincs bekapcsolva, az új üzenetekhez a kliens kérje le újra a beszélgetést.

Az esemény `startsAt` és `endsAt` mezői teljes dátum-idő értékek, így az esemény éjfél utánra is átnyúlhat, például `2026-12-20T22:00:00+01:00` – `2026-12-21T02:00:00+01:00`.

## Teszt és build

- `npm test`
- `npm run test:e2e`
- `npm run build`
