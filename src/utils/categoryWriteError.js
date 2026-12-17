export function isCategoryWriteConflict(error) {
  const issues = error?.graphQLErrors ?? [];
  const networkIssues = error?.networkError?.result?.errors ?? [];
  return [...issues, ...networkIssues].some(issue =>
    /\bpresents_category_(busy|changed)\b/.test(issue.message));
}
