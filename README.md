# Vigilance Violence - Monitor

Système de veille géopolitique permettant de visualiser en temps réel les évènements violents en France via une carte interactive.

## 🚀 Fonctionnalités

*   **Carte Interactive** : Visualisation des incidents avec code couleur selon la gravité (1-5).
*   **Filtrage** : Tri par catégorie (Emeute, Agression, Manifestation, Autre).
*   **Pipeline IA (Simulé)** : Script d'ingestion capable d'analyser des flux textuels pour en extraire les entités et coordonnées géographiques.
*   **Base de Données Géospatiale** : Utilisation de PostGIS via Supabase pour stocker et requêter les points géographiques.

## 🛠 Stack Technique

*   **Frontend** : React, Vite, TailwindCSS, React-Leaflet.
*   **Backend** : Supabase (PostgreSQL + PostGIS).
*   **Scripts** : TypeScript, Node.js.

## 📦 Installation et Lancement

### Préoccupations

1.  Avoir Node.js installé.
2.  Avoir un projet [Supabase](https://supabase.com) créé.

### 1. Installation

```bash
cd violent-events-monitor
npm install
```

### 2. Configuration Supabase

1.  Allez dans `supabase/schema.sql`.
2.  Exécutez ce script SQL dans l'interface de votre projet Supabase (SQL Editor).
3.  Créez un fichier `.env` à la racine du dossier `violent-events-monitor` :

```env
VITE_SUPABASE_URL=votre_url_supabase
VITE_SUPABASE_ANON_KEY=votre_anon_key_public
SUPABASE_SERVICE_KEY=votre_service_role_key_secret_pour_le_script_ingestion
```

### 3. Lancer le Frontend Localement

```bash
npm run dev
```

### 4. Lancer le Script d'Ingestion (IA)

Ce script génère des évènements fictifs (Mock) et les insère en base de données pour tester l'application.

```bash
npx tsx scripts/ingest.ts
```

### 5. Automatisation avec Supabase Edge Functions

Pour exécuter le script dans le cloud :

1.  Définissez les variables d'environnement secrètes :
    ```bash
    supabase secrets set VITE_SUPABASE_URL=votre_url SUPABASE_SERVICE_KEY=votre_service_key GEMINI_API_KEY=votre_api_key
    ```
2.  Déployez la fonction :
    ```bash
    supabase functions deploy ingest-events --no-verify-jwt
    ```
3.  **Planifier l'exécution (Cron) avec Vault** :
    Allez dans `supabase/schema.sql`.
    *   Exécutez la création des extensions (`pg_net`, `pg_cron`, `vault`).
    *   **Important** : Exécutez les commandes `insert into vault.secrets` en remplaçant `<project-ref>` et `<your-anon-key>` par vos vraies valeurs.
    *   Exécutez la commande `cron.schedule`.
    Ceci permet de ne pas écrire vos clés en dur dans le job Cron.

## 🚢 Déploiement

### Vercel

Ce projet est optimisé pour Vercel.

1.  Installez la Vercel CLI ou connectez votre repo GitHub à Vercel.
2.  Ajoutez les variables d'environnement (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) dans le dashboard Vercel.
3.  Déployez !

```bash
vercel
```

## 🔮 Évolutions Futures

*   Connecter l'API OpenAI/Gemini réelle dans `scripts/ingest.ts`.
*   Connecter des flux RSS réels (Google News, Twitter API).
*   Automatiser le script via CRON (GitHub Actions).

