# TP3 - Securisation d'une application E-Learning avec OAuth2 / OpenID Connect

## Architecture (Keycloak <-> React <-> Spring Boot)

Architecture diagram.

![Architecture](images/architecture.png)

---

## Integration du frontend React avec Keycloak

Frontend: `frontend/`

1) Installer Keycloak JS

```bash
cd frontend
npm install
npm install keycloak-js
```

2) Config Keycloak

`frontend/src/keycloak.js`

```js
url: "http://localhost:8080",
realm: "elearning-realm",
clientId: "react-client"
```

3) Authentification OIDC
   - `login-required`
   - PKCE active
   - Refresh token automatique

4) Recuperer:
   - Profil via `/userinfo`
   - Roles via `/me`

5) Proteger l'UI:
   - Admin: creation / edition / suppression
   - Student: lecture seule

Lancer le front:

```bash
cd frontend
npm run dev
```

Frontend access request screen.

![Frontend access request](images/frontend-request-access-part3.png)

Student UI view.

![UI student](images/user1-interface-part3.png)

Admin UI view.

![UI admin](images/admin-interface-part3.png)

## Configuration du serveur d'identite (Keycloak)

1) Lancer Keycloak avec Docker

```bash
docker run --name keycloak -p 8080:8080 \
  -e KEYCLOAK_ADMIN=admin \
  -e KEYCLOAK_ADMIN_PASSWORD=admin \
  quay.io/keycloak/keycloak:25.0 start-dev
```

2) Creer le realm `elearning-realm`  
3) Creer le client `react-client`
   - Type: Public
   - Standard Flow: ON
   - Redirect URI: `http://localhost:3000/*`
4) Creer les roles:
   - `ROLE_STUDENT`
   - `ROLE_ADMIN`
5) Creer deux utilisateurs:
   - `user1` -> `ROLE_STUDENT`
   - `admin1` -> `ROLE_ADMIN`
6) Verifier `/protocol/openid-connect/userinfo` avec un token utilisateur.

Userinfo verification for user1.

![Userinfo user1](images/endpoint-verification-part1_user1.png)

Userinfo verification for admin1.

![Userinfo admin1](images/endpoint-verification-part1_admin1.png)

---

## Securisation du backend Spring Boot

Backend: `backend/`

1) Dependances:
   - Spring Web
   - Spring Security
   - OAuth2 Resource Server

2) Config JWT (issuer Keycloak)

`backend/src/main/resources/application.properties`

```
spring.security.oauth2.resourceserver.jwt.issuer-uri=http://localhost:8080/realms/elearning-realm
```

3) Endpoints proteges:
   - `GET /courses` -> STUDENT + ADMIN
   - `POST /courses` -> ADMIN
   - `GET /me` -> claims du token

4) Role mapping:
   - Le backend lit les roles realm + client.

5) Lancer l'API:

```bash
cd backend
mvn spring-boot:run
```

Token retrieval (student) via Postman.

![Token student](images/get_token_student_postman_part2.png)

GET courses as student.

![GET courses student](images/get_courses_student_part2.png)

POST courses as student (forbidden).

![POST courses student forbidden](images/post_courses_student_fails_part2.png)

POST courses as admin (allowed).

![POST courses admin allowed](images/post_courses_student_success_part2.png)

---
