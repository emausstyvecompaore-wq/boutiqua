# Cahier des charges

## Application web de gestion de stock pour boutique

**Version :** 1.0  
**Date :** 01 décembre 2026  
**Devise :** Franc CFA (FCFA / XOF)  
**Statut :** Document fonctionnel prêt à validation

---

## 1. Objet du document

Le présent cahier des charges définit les objectifs, les fonctionnalités, les exigences techniques, les contraintes, les livrables et les critères d’acceptation de l’application web de gestion de stock destinée à une boutique.

Il sert de base commune au client, au prestataire et aux utilisateurs pour la validation du projet. Les besoins non explicitement indiqués comme obligatoires restent soumis à validation.

## 2. Contexte et objectifs

La boutique souhaite centraliser la gestion de son catalogue, de ses stocks, de ses fournisseurs, de ses clients et de ses opérations commerciales. L’application doit réduire les erreurs de saisie, empêcher les sorties supérieures au stock disponible, faciliter le suivi des entrées et sorties, et fournir une vision rapide de la situation économique.

### Objectifs

- Connaître en temps réel les quantités disponibles.
- Tracer toutes les entrées et sorties de stock.
- Alerter sur les stocks faibles et les ruptures.
- Générer des bons d’entrée et de sortie imprimables.
- Faciliter la recherche rapide avec le SKU ou le code-barres.
- Produire les données nécessaires au suivi administratif et comptable.
- Protéger les fonctions sensibles par une authentification.
- Fournir une interface utilisable sur ordinateur, tablette et mobile.

## 3. Périmètre

### 3.1 Inclus dans la version 1

- Administration sécurisée par identifiant et mot de passe.
- Tableau de bord avec indicateurs et graphiques.
- Catalogue de produits et catégories.
- Gestion des fournisseurs et des clients.
- Bons d’entrée et de sortie.
- Historique filtrable.
- Bons imprimables et exports CSV.
- Génération d’étiquettes code-barres.
- Recherche de produit par SKU ou code-barres.
- Paramètres généraux de la boutique.
- Sauvegarde locale des données SQLite.
- Remise à zéro des données métier après confirmation.

### 3.2 Raisons de mouvement prises en charge

Entrées :

- Approvisionnement fournisseur.
- Retour client.
- Ajustement positif.
- Autre entrée.

Sorties :

- Vente.
- Retour fournisseur.
- Perte ou casse.
- Ajustement négatif.
- Autre sortie.

### 3.3 Hors périmètre

Sauf demande supplémentaire et devis spécifique :

- Vente au détail avec caisse et encaissement multi-modes.
- Comptabilité générale.
- Facturation fiscale.
- Paiement mobile intégré.
- Gestion multi-magasins.
- Gestion des droits pour plusieurs utilisateurs.
- Synchronisation temps réel entre plusieurs boutiques.
- Application mobile native.
- Intégration fiscale ou douanière.
- Gestion des achats via commandes fournisseurs.

## 4. Acteurs et rôles

| Acteur | Responsabilités |
|---|---|
| Administrateur | Gère les paramètres, les produits, les partenaires, les mouvements et l’historique |
| Prestataire technique | Installe, maintient, corrige et documente l’application |

Dans la version actuelle, un seul rôle administrateur est prévu.

## 5. Exigences fonctionnelles

### 5.1 Authentification

- La connexion nécessite un identifiant et un mot de passe.
- Les mots de passe doivent être hachés et jamais conservés en clair.
- Une session valide doit être identifiée par un jeton.
- Les routes protégées doivent refuser les accès sans jeton valide.
- L’administrateur doit pouvoir modifier son identifiant et son mot de passe.
- Une session doit être invalidée lors de la déconnexion.

Critère d’acceptation : un utilisateur non connecté ne peut pas accéder aux données ni aux fonctions protégées.

### 5.2 Paramètres de la boutique

L’administrateur doit pouvoir configurer :

- Nom de la boutique.
- Téléphone.
- Adresse.
- Adresse électronique.
- Devise principale.
- Niveau minimal de stock par défaut.

Ces informations doivent apparaître dans l’application et sur les bons.

### 5.3 Produits

Chaque produit comprend :

- Référence SKU.
- Code-barres.
- Nom.
- Catégorie.
- Unité de mesure.
- Prix d’achat.
- Prix de vente.
- Quantité disponible.
- Seuil d’alerte.
- Notes optionnelles.

Fonctions attendues :

- Créer, consulter, modifier et supprimer un produit.
- Générer automatiquement SKU et code-barres lorsqu’ils ne sont pas renseignés.
- Rechercher par nom, SKU ou code-barres.
- Filtrer les produits par catégorie.
- Exporter le catalogue au format CSV.
- Imprimer une étiquette code-barres.
- Empêcher la suppression d’un produit ayant un historique de mouvement.

Critère d’acceptation : aucune valeur négative de stock ou de prix ne doit être acceptée lors de la création ou modification normale.

### 5.4 Catégories

- Ajouter, modifier, supprimer et consulter une catégorie.
- Chaque catégorie contient un nom, une couleur et une description.
- Le nombre de produits associés doit être affiché si disponible.

### 5.5 Fournisseurs

- Ajouter, modifier, supprimer et consulter un fournisseur.
- Renseigner le nom, le téléphone, l’adresse électronique, l’adresse et les notes.
- Associer un fournisseur à une entrée de stock.

### 5.6 Clients

- Ajouter, modifier, supprimer et consulter un client.
- Renseigner le nom, le téléphone, l’adresse électronique, l’adresse et les notes.
- Associer un client à une sortie de stock.

### 5.7 Entrées de stock

L’utilisateur doit pouvoir enregistrer :

- Une référence de bon.
- Une date.
- Une raison.
- Un fournisseur, lorsqu’il est applicable.
- Une ou plusieurs lignes de produits.
- La quantité et le prix unitaire de chaque ligne.
- Une note.

Lors de la validation :

- Une entrée positive met à jour le stock.
- Le montant total est recalculé à partir des lignes.
- La transaction doit être enregistrée intégralement ou annulée en cas d’erreur.

### 5.8 Sorties de stock

L’utilisateur doit pouvoir enregistrer une sortie avec les mêmes informations que pour une entrée, avec en plus ou selon les cas un client.

Lors de la validation :

- La quantité demandée doit être vérifiée pour chaque produit.
- Toute quantité supérieure au stock disponible doit être refusée.
- Une sortie valide réduit immédiatement le stock.
- Le montant total est recalculé.
- La transaction doit être enregistrée intégralement ou annulée en cas d’erreur.

Critère d’acceptation : il est impossible de valider une sortie dépassant le stock disponible.

### 5.9 Historique des mouvements

- Afficher toutes les opérations avec date, référence, type, raison, partenaire et montant.
- Filtrer par type et période.
- Rechercher par référence ou partenaire.
- Consulter le détail d’un bon.
- Imprimer un bon au format adapté.
- Exporter les mouvements au format CSV.

### 5.10 Tableau de bord

Le tableau de bord doit afficher :

- Valeur du stock disponible.
- Nombre de produits.
- Quantité totale en stock.
- Nombre de produits en alerte.
- Nombre de produits en rupture.
- Entrées et sorties sur une période choisie.
- Graphique comparatif des entrées et sorties.
- Liste des produits à réapprovisionner.
- Accès rapides aux opérations courantes.

La période doit pouvoir être sélectionnée entre au moins 7, 30, 90 et 365 jours.

### 5.11 Codes-barres

- Générer des codes-barres au format CODE128.
- Afficher une étiquette imprimable.
- Rechercher exactement un produit avec un code-barres ou un SKU.
- Préremplir correctement une ligne de mouvement après recherche.

## 6. Exigences techniques

| Élément | Technologie retenue |
|---|---|
| Frontend | React 18, Vite, Tailwind CSS |
| Interface | HTML5, CSS3, JavaScript |
| Backend | Node.js 24, Express |
| Base de données | SQLite |
| Graphiques | Recharts |
| Codes-barres | JsBarcode |
| Authentification | Jeton signé HMAC-SHA256 |
| Sécurité des mots de passe | crypto.scryptSync et comparaison sécurisée |

### Architecture

L’application suit une architecture client/serveur REST. Le frontend communique avec une API Express. Les données sont stockées dans SQLite. Le serveur de production doit pouvoir servir directement l’API et le frontend compilé.

### Ports et URLs

- Développement frontend : `http://localhost:5173`
- API et serveur : `http://localhost:3001`
- Production : serveur unique sur `http://localhost:3001`, configurable selon l’hébergement

## 7. Exigences non fonctionnelles

### 7.1 Disponibilité

- L’application doit fonctionner sans connexion Internet tant qu’elle est hébergée localement.
- Une perte de connexion réseau ne doit pas corrompre les données déjà validées.

### 7.2 Performances

- Affichage du tableau de bord en moins de trois secondes dans un usage normal.
- Recherche et filtrage reactifs sur un catalogue de taille boutique.
- Sauvegarde d’un mouvement en moins de deux secondes dans un usage normal.

### 7.3 Sécurité

- Authentification obligatoire pour les données métier.
- Mots de passe hachés.
- Jetons avec secret serveur.
- Validation côté serveur de toutes les données reçues.
- Transactions SQLite pour les mouvements de stock.
- Protection contre les sorties dépassant le stock disponible.

### 7.4 Compatibilité

- Navigateurs modernes : Chrome, Edge, Firefox et Safari récents.
- Interface responsive sur ordinateur, tablette et mobile.
- Impression A4 lisible pour les bons.
- CSV encodé en UTF-8 avec BOM pour une ouverture correcte dans Excel.

### 7.5 Maintenabilité

- Code organisé en frontend, backend, routes, services et tests.
- Variables de configuration centralisées.
- Scripts simples de développement, compilation, démarrage et test.
- Documentations d’installation et d’utilisation à fournir.

### 7.6 Sauvegarde

- Sauvegarde automatique périodique recommandée pour la base SQLite.
- Procédure de restauration documentée.
- Une sauvegarde avant remise à zéro des données métier doit être réalisée.

## 8. Modèle de données

Les principales données sont :

- Paramètres administrateur et de boutique.
- Catégories.
- Produits.
- Fournisseurs.
- Clients.
- Bons de mouvement.
- Lignes de mouvement.

Chaque ligne de mouvement conserve :

- Le produit concerné.
- La quantité.
- Le prix unitaire au moment de l’opération.
- Le sous-total.

Les contraintes suivantes doivent être respectées :

- Clés étrangères activées.
- Produit lié à un mouvement protégé contre la suppression.
- Transactions atomiques pour les mouvements.

## 9. Contraintes d’exploitation

- L’application doit être disponible sur Windows pour l’environnement initial.
- Une instance peut utiliser SQLite sur disque.
- Les données ne doivent pas être effacées lors d’une mise à jour applicative.
- Tout remplacement ou migration de la base doit être sauvegardé au préalable.
- Les identifiants de démonstration doivent être modifiés en production.

## 10. Livrables attendus

- Code source complet.
- Frontend compilé.
- Backend Express opérationnel.
- Base SQLite initialisée.
- Guide d’installation.
- Guide d’utilisation.
- Cahier des charges validé.
- Rapport de réalisation.
- Scripts de démarrage.
- Tests automatisés.
- Archive ou procédure de sauvegarde.

## 11. Recette et critères d’acceptation

La recette est considérée comme réussie lorsque :

1. Les comptes administrateur peuvent se connecter et se déconnecter.
2. Les paramètres de la boutique sont modifiables.
3. Les catégories, produits, fournisseurs et clients peuvent être gérés.
4. Les entrées augmentent correctement le stock.
5. Les sorties diminuent correctement le stock.
6. Une sortie supérieure au stock disponible est refusée.
7. Le tableau de bord présente des données cohérentes.
8. Les alertes de stock faible et de rupture sont correctes.
9. Le code-barres correspond au produit recherché.
10. Les bons peuvent être affichés et imprimés.
11. Les exports CSV sont lisibles.
12. Le mode production démarre correctement.
13. Les tests automatisés passent sans échec.
14. Le frontend reste utilisable sur mobile et tablette.

## 12. Tests de base

Les tests doivent couvrir au minimum :

- Accès protégé sans jeton.
- Connexion valide et invalide.
- Création d’un produit.
- Recherche par code-barres.
- Création d’une entrée.
- Création d’une sortie valide.
- Refus d’une sortie supérieure au stock.
- Suppression d’un produit mouvementé.
- Calcul des indicateurs du tableau de bord.
- Lecture et modification des paramètres.
- Remise à zéro des données métier.

## 13. Planning indicatif

| Phase | Contenu | Durée indicative |
|---|---|---:|
| Analyse | Validation du cahier des charges | 2 à 3 jours |
| Conception | Architecture, maquettes et modèle de données | 3 à 5 jours |
| Développement | Frontend, API et base de données | 10 à 15 jours |
| Tests | Tests unitaires, intégration et recette | 3 à 5 jours |
| Déploiement | Installation, formation et mise en service | 1 à 2 jours |

Les durées peuvent varier selon la disponibilité des utilisateurs et le nombre d’évolutions demandées.

## 14. Maintenance et évolution

Une maintenance ultérieure pourra porter sur :

- Comptes utilisateurs et rôles.
- Vente avec encaissement.
- Factures et devis.
- Gestion des lots et dates d’expiration.
- Inventaires physiques.
- Notifications par e-mail ou SMS.
- Multi-magasins.
- Déploiement sur hébergement distant.
- Sauvegarde automatisée dans le cloud.
- Gestion des permissions.

Toute évolution doit faire l’objet d’une spécification, d’un coût et d’un délai validés avant développement.

## 15. Validation

| Rôle | Nom | Date | Signature |
|---|---|---|---|
| Client |  |  |  |
| Responsable métier |  |  |  |
| Prestataire |  |  |  |

---

**Fin du document**
