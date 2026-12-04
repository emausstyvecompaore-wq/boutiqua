# Gestion de Stock — Boutique (Entrées & Sorties)

Application web complète de gestion de stock pour boutique (entrées, sorties, alertes, codes-barres, fournisseurs, clients, bons PDF et exports CSV) avec devise par défaut en **FCFA**.

## Stack technique
- **Frontend** : React 18, Vite, Tailwind CSS, Lucide Icons, Recharts, JsBarcode
- **Backend** : Node.js 24, Express, SQLite natif (`node:sqlite`)

## Identifiants par défaut
- **Identifiant** : `admin`
- **Mot de passe** : `admin123`
*(Modifiables depuis le menu **Paramètres** une fois connecté.)*

## Démarrage rapide

### Mode Développement (API + Frontend avec rechargement à chaud)
```powershell
npm.cmd run dev
```
- Frontend : `http://localhost:5173`
- Backend API : `http://localhost:3001`

### Mode Production (serveur unique servant l'API et le frontend compilé)
```powershell
npm.cmd run build
npm.cmd start
```
Puis ouvrez `http://localhost:3001` dans votre navigateur.

### Tests automatisés
```powershell
npm.cmd test
```
