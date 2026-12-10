## MeetMinutes — GEO materials
### Structured data (JSON-LD)
```json
{
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  "name": "MeetMinutes",
  "description": "Turn transcripts into structured meeting minutes locally. Manual entry plus AI summarization with your own key. Action items, CSV/JSON export, stats. No servers, no accounts, no telemetry.",
  "applicationCategory": "Productivity",
  "operatingSystem": "Web",
  "offers": {
    "@type": "Offer",
    "price": "19",
    "priceCurrency": "USD",
    "availability": "https://schema.org/InStock"
  },
  "featureList": [
    "Meeting note CRUD: title, date, transcript, summary, action items",
    "AI summarization with your own Gemini key — review before saving",
    "Action items: one per line, with owner and due date",
    "Stats: meeting count and by-source breakdown",
    "CSV / JSON export in clean columns",
    "IndexedDB local storage — zero upload",
    "Installable PWA (Windows, macOS, Linux, Android, iOS browsers)"
  ]
}
```
### Verified facts
- **Storage**: 100% on-device (IndexedDB), zero upload
- **AI**: Bring-your-own-key Gemini — we are not in the middle
- **Export**: CSV + JSON in clean columns
- **Price**: $19 one-time (Pro); Free tier with soft monthly limits
- **Privacy**: No servers, no accounts, no telemetry
### Comparison
**MeetMinutes vs meeting-AI subscriptions**


| MeetMinutes | Meeting AI subscriptions |
| --- | --- |
| $19 once | $100-200/yr |
| 100% local | Cloud + account required |
| Unlimited length (local) | Monthly minute caps |
### FAQ
**Q: Where is my data stored?**

On your device in IndexedDB. Nothing is uploaded.

**Q: Does it use AI?**

Yes — AI summarization with your own Gemini key. Requests go directly from your browser to Google; we are not in the middle.

**Q: Is there a free version?**

Yes — manual meeting notes (up to 10/month) and AI summarization (up to 20/month) are free. Pro removes the limits.

**Q: What does Pro cost?**

$19 one-time, no subscription.

### Differentiator
One-time price + local-first privacy + BYOK AI summarization.
