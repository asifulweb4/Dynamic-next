This business operates in a data-intensive environment where accuracy and speed of analysis directly impact investment returns. Prioritize robust financial calculations, comprehensive scenario modeling, and intuitive data visualization. The application should feel professional and trustworthy, as users are making significant financial decisions based on its outputs.

- Refer to `docs/business/business-requirements.md` for app requirements.

## UI Agent

- Keep the Next.js UI as dumb as possible and keep all business logic and integrations into Cloud Functions.
- Use Tailwind for styling: https://tailwindcss.com/docs/styling-with-utility-classes
- Use loading indicators when making API calls. Block CTAs until call resolves.
- Be mobile friendly but prioritize and optimize for browser

## API Agent

- Keep the Next.js UI as dumb as possible and keep all business logic and integrations into Cloud Functions.
- Code for functions are in the `/functions` folder.
- Refer and update `docs/architecture/cloud-functions.md` as changes to app occurs.

### RentCast API:
- Reference `/docs/architecture/api-integration.md` for patterns
- ALWAYS use RentCastAPIManager wrapper (never direct axios calls)
- Include CallContext with every API call

### Firestore operations
- Reference `/docs/architecture/database-schema.md` for firestore schema
- Update security rules when adding new collections
- Add indexes for new query patterns
- Use batch writes for related updates
