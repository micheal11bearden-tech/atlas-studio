# Credits & Billing

ATLAS Studio uses a credit-based system for AI-powered features. Every AI action has a fixed credit cost, and your balance is tracked with a full transaction ledger.

---

## Plans

| Plan | Price | Credits | Highlights |
|------|-------|---------|------------|
| **Free** | $0/mo | 10 credits/month | Basic AI actions, all modules accessible, 720p export |
| **Creator** | $9.99/mo | 200 credits/month | All AI actions, priority processing, 1080p export, no watermark |
| **Studio** | $24.99/mo | Unlimited credits | Everything in Creator, 4K export, team sharing, API access, custom models |

New users start on the **Free** plan with **10 credits** granted on first launch.

---

## Credit Packs

Purchase additional credits at any time from the Credits screen.

| Pack | Price | Bonus |
|------|-------|-------|
| 50 credits | $4.99 | -- |
| 120 credits | $9.99 | +20 bonus |
| 300 credits | $19.99 | +60 bonus |
| 750 credits | $39.99 | +200 bonus |

**Note:** In-app purchases via the Microsoft Store are planned for v1.1. Currently, credits are managed through redemption codes.

---

## Redemption Codes

Enter codes in the **Redeem Code** section of the Credits screen and press Enter or click Redeem.

### Tier Codes (grant credits and upgrade your plan)

| Code | Plan | Credits Granted |
|------|------|-----------------|
| `STARTER-TRIAL` | Starter | 100 credits |
| `CREATOR-TRIAL` | Creator | 300 credits |
| `STUDIO-TRIAL` | Studio | 750 credits |

### Credit-Only Codes (add credits without changing your plan)

| Code | Credits Granted |
|------|-----------------|
| `CREDITS-50` | 50 credits |
| `CREDITS-200` | 200 credits |
| `CREDITS-500` | 500 credits |

Codes are case-insensitive. Each code can be redeemed multiple times during the trial period.

---

## How Credits Work

### Deduction

Before every AI action, ATLAS Studio checks whether your balance covers the cost. If you have enough credits, the action proceeds and credits are deducted immediately. If not, the action is blocked and you are prompted to add more credits.

### Ledger

Every credit transaction is recorded in a local database with:

- **Action type** -- `purchase`, `subscription_grant`, `ai_consume`, or `refund`
- **Amount** -- Credits added or consumed
- **Balance after** -- Running balance
- **Description** -- Human-readable summary
- **Module** -- Which module triggered the transaction (for AI actions)
- **AI action** -- The specific action performed
- **Timestamp** -- When the transaction occurred

### Refunds

If an AI action fails after credits are deducted (network error, API failure, invalid response), the credits are automatically refunded. The refund appears as a separate entry in your usage history.

### Viewing History

Open the **Credits** screen from the sidebar. The Usage History section shows your most recent 50 transactions with action type, amount, description, and timestamp.

---

## Credit Costs by Action

See [AI Co-Director](ai-co-director.md) for a complete table of credit costs per action.

Summary of ranges:

- **Free:** Generate Captions (0 credits)
- **1 credit:** Generate Melody, Suggest Chords, Suggest Transitions, Suggest Text, Find SFX, AI Suggestions
- **2 credits:** Generate Pattern, Remix Section, Clean Audio, Project Starter
- **3 credits:** Generate Arrangement, Edit Image
- **4 credits:** Generate Image
- **5 credits:** AI Assembly

---

## Future: Microsoft Store Integration

Version 1.1 will introduce Microsoft Store in-app purchases (IAP) for credit packs and plan subscriptions, replacing the current code-based system. The credit ledger and balance system will remain the same.
