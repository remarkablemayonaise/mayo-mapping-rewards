# Mayo Mapping Rewards System

Automation for distributing **MayoCoin** rewards to contributors to distributed-computing projects.

The system currently rewards participants in:

- **MilkyWay@Home**
- **Einstein@Home**

The project originated with **MrNosock** and has subsequently been modified and adapted for MayoCoin. This repository preserves the current working version of the system.

## How it works

The application uses participant information and reward records stored in MongoDB to calculate and distribute MayoCoin rewards.

A distribution run broadly:

1. Retrieves current contributor information.
2. Matches contributors with their stored reward records.
3. Calculates outstanding rewards.
4. Applies the configured MayoCoin-per-point rate.
5. Applies the maximum payout limit.
6. Sends MayoCoin payments through the Stellar network.
7. Updates the corresponding reward records in MongoDB.

The application processes the supported projects in sequence and then exits.

## Configuration

General reward settings are stored in `settings.json`:

| Setting | Current value | Description |
|---|---:|---|
| `PayoutIntervalInHours` | `24` | Payout interval |
| `MayoTokenPerPoint` | `0.2` | MayoCoin awarded per qualifying point |
| `MaxPayoutOnRun` | `10000000` | Maximum MayoCoin distributed in one run |
| `OverrideFee` | `false` | Whether to override the normal Stellar transaction fee |
| `OverrideFeeAmount` | `500` | Fee used when fee override is enabled |

These settings contain no private credentials and are kept in the repository.

## Secrets

Private configuration is stored in `.env` and is deliberately **not committed to Git**.

The application uses environment variables including:

```text
PRIVATE_KEY
MONGO_URL
```

`PRIVATE_KEY` is the Stellar signing key used for payments.

`MONGO_URL` is the MongoDB connection string.

**Never commit the live `.env` file or expose these values.**

## Installation

Install Node.js, then install the project dependencies:

```bash
npm install
```

If dependencies change, running `npm install` again will update the local installation from `package-lock.json`.

## Running a distribution

To run a reward distribution:

```bash
npm run start
```

The application performs the distribution and exits when processing is complete.

## Payout safeguards

The distribution code includes several protections around payouts:

- A maximum payout per run is enforced.
- Stellar payments are retried when appropriate.
- Reward balances are updated in MongoDB as part of the payout process.
- The application processes the two supported projects sequentially.
- The signing key remains outside the repository.

The payout system should be treated as **live financial software**. Changes to reward calculations, Stellar transactions, MongoDB updates or payout settings should be tested and reviewed before being used against the live environment.

## Project structure

```text
.
├── index.js
├── settings.json
├── package.json
├── package-lock.json
└── src/
    ├── distribute.js
    ├── mongo.js
    ├── wait.js
    └── models/
        ├── einsteinProfile.js
        └── milkyProfile.js
```

### Main components

**`index.js`**  
Entry point for the application.

**`src/distribute.js`**  
Core reward calculation and Stellar payout logic.

**`src/mongo.js`**  
MongoDB connection handling.

**`src/models/`**  
MongoDB models for MilkyWay and Einstein@Home participant records.

**`src/wait.js`**  
Timing logic retained from the original project.

**`settings.json`**  
Non-secret reward configuration.

## Files deliberately excluded from Git

The repository excludes local or sensitive files including:

- `.env`
- `node_modules/`
- `*.log`
- `*.bak`
- local editor configuration

This keeps the repository suitable for backup and recovery without publishing credentials or local runtime data.

## Attribution

The original project was supplied by **MrNosock**.

The current repository represents the version subsequently modified and adapted for MayoCoin and its present reward-distribution setup.

Original project structure and attribution are retained where practical.

## Operational note

This repository is primarily a **preservation and backup of the working reward system**.

It is not intended to be a clean-room rewrite. Before making
