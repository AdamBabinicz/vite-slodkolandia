import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";

export async function registerRoutes(app: Express): Promise<Server> {
  // Trasa obsługująca plik llms.txt bezpośrednio ze skryptu Express
  app.get("/llms.txt", (_req, res) => {
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.send(`# SŁODKOLANDIA wita: - Wypożyczalnia Atrakcji Imprezowych

> SŁODKOLANDIA wita: to firma z siedzibą w Radomiu, specjalizująca się w wynajmie atrakcji imprezowych, wyposażenia eventowego oraz obsłudze gastronomicznej wydarzeń.

## Podstawowe informacje
- Nazwa firmy: SŁODKOLANDIA wita:
- Strona internetowa: https://www.slodkolandia.cba.pl
- Adres: ul. Żeromskiego 95/97, 26-610 Radom, Polska
- Telefon: +48 531 890 827
- E-mail: mariuszek1989poczta@wp.pl
- Obszar działania: Radom, Warszawa, Lublin i okolice

## Oferta i Usługi
- Namioty imprezowe i plenerowe
- Meble eventowe (stoły, krzesła, obrusy)
- Zamki i zjeżdżalnie dmuchane
- Wata cukrowa i popcorn
- Fontanny czekoladowe

## Linki do podstron
- [Strona Główna](https://www.slodkolandia.cba.pl/pl)
- [Oferta](https://www.slodkolandia.cba.pl/pl/oferta)
- [Cennik](https://www.slodkolandia.cba.pl/pl/cennik)
- [Galeria](https://www.slodkolandia.cba.pl/pl/galeria)
- [Opinie](https://www.slodkolandia.cba.pl/pl/opinie)
- [O nas](https://www.slodkolandia.cba.pl/pl/o-nas)
- [Kontakt](https://www.slodkolandia.cba.pl/pl/kontakt)
`);
  });

  // put application routes here
  // prefix all routes with /api

  // use storage to perform CRUD operations on the storage interface
  // e.g. storage.insertUser(user) or storage.getUserByUsername(username)

  const httpServer = createServer(app);

  return httpServer;
}
