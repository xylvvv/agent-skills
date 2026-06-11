# Frontend Search Patterns

Use `rg` first when available. Start with routes/pages, then trace handlers, state, data fetching, and UI states.

## Route and Page Entries

- React Router: `createBrowserRouter|createHashRouter|Routes|Route path|loader|action|useNavigate|Navigate`
- Next.js: `app/.*/page\\.|pages/.*\\.|layout\\.|loading\\.|error\\.|not-found\\.|middleware\\.|route\\.`
- Vue/Nuxt: `createRouter|routes:|definePageMeta|pages/|middleware|useRouter|navigateTo`
- Angular: `Routes|RouterModule|path:|canActivate|resolve|component:`
- Remix/SvelteKit: `loader|action|load\\(|\\+page|\\+layout|\\+server`

## User Interaction

- Events: `onClick|onSubmit|onChange|onBlur|onSelect|onKeyDown|handle[A-Z]|emit\\(|v-on|@click`
- Forms: `react-hook-form|Formik|zod|yup|schema|validate|rules|required|disabled`
- Navigation: `navigate|router.push|router.replace|Link|redirect|history.push`

## State and Data

- React state: `useState|useReducer|useContext|createContext|useMemo|useEffect`
- Stores: `redux|createSlice|dispatch|selector|zustand|create\\(|mobx|pinia|defineStore`
- Data fetching: `fetch\\(|axios|useQuery|useMutation|SWR|graphql|urql|apollo|trpc`
- Cache/mutation: `queryKey|invalidateQueries|setQueryData|optimistic|rollback|revalidate`

## UI States and Boundaries

- UI states: `loading|isLoading|pending|error|isError|empty|disabled|skeleton|toast|modal`
- Permissions: `permission|role|guard|feature.?flag|experiment|abTest|can\\(|allowed`
- Persistence/browser: `localStorage|sessionStorage|cookie|URLSearchParams|window\\.location`
