# Instructions for coding assistants

## Lead enrichment (mailbox export -> Sales cockpit leads)

When asked to turn a mailbox export, Google Takeout file or customer list into
leads, to "enrich" or "profile" leads, or to continue a lead batch, follow
`tools/lead-enrichment/PLAYBOOK.md` exactly. In short:

- Customer data stays in `C:\Users\PC\Documents\lead-data\<source>\`, never in this repo.
- Scripts in `tools/lead-enrichment/scripts/` do the mechanical steps; you read
  the conversations and write the profiles into a notes file.
- Agree which lead numbers you are covering before you start, so two
  assistants never profile the same lead.
- The owner is non-technical: report results in plain language.
