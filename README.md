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
| GET | `/api/users/:id` | Nyilvános profil és közelgő programjai | Nem |
| GET | `/api/events` | Közelgő programok; `page`, `pageSize`, `category`, `search` szűrők | Nem |
| GET | `/api/events/:id` | Program részletei | Nem |
| POST | `/api/events` | Program létrehozása | Igen |
| PATCH | `/api/events/:id` | Saját program módosítása | Igen |
| DELETE | `/api/events/:id` | Saját program törlése | Igen |
| POST | `/api/events/:id/join` | Jelentkezés programra | Igen |
| DELETE | `/api/events/:id/join` | Jelentkezés visszavonása | Igen |
| GET | `/api/events/mine/registrations` | Saját közelgő jelentkezések | Igen |
| POST | `/api/events/:id/bookmark` | Program mentése | Igen |
| DELETE | `/api/events/:id/bookmark` | Mentés törlése | Igen |
| GET | `/api/events/mine/bookmarks` | Mentett programok | Igen |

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

## Teszt és build

- `npm test`
- `npm run test:e2e`
- `npm run build`
