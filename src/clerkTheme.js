const shadow = "0 18px 55px rgba(77, 32, 88, .16), 0 3px 10px rgba(77, 32, 88, .06)";

const form = {
  elements: {
    rootBox: { width: "100%", minWidth: 0 },
    cardBox: { width: "100%", maxWidth: "100%", borderRadius: "24px", boxShadow: shadow },
    card: { padding: "clamp(20px, 6vw, 36px)", gap: "24px" },
    headerTitle: { color: "var(--brand)", fontSize: "1.55rem", fontWeight: 750, letterSpacing: "-.035em" },
    headerSubtitle: { fontSize: ".94rem", color: "var(--gift-description)" },
    socialButtonsBlockButton: { minHeight: "46px", borderRadius: "14px" },
    socialButtonsBlockButtonText: { fontSize: ".94rem", fontWeight: 600 },
    formFieldInput: { minHeight: "46px", borderRadius: "12px", fontSize: "16px" },
    formButtonPrimary: {
      minHeight: "46px", borderRadius: "24px", fontSize: ".96rem", fontWeight: 700,
      background: "var(--primary)",
      boxShadow: "0 5px 14px #76258026",
      "&:hover": { background: "var(--brand)" },
    },
    footerActionLink: { color: "var(--primary)", fontWeight: 700 },
  },
};

const menuAction = {
  minHeight: "44px", padding: "10px 14px", border: 0, borderRadius: "12px",
  gap: "12px", color: "var(--text)", font: "600 .875rem system-ui",
  "& svg": { color: "var(--primary)", width: "18px", height: "18px" },
  "&:hover, &:focus-visible": { backgroundColor: "var(--icon-hover)" },
};

export const appearance = {
  variables: {
    fontFamily: "system-ui, sans-serif",
    borderRadius: "0.85rem",
  },
  signIn: form,
  signUp: form,
  userButton: {
    elements: {
      userButtonAvatarBox: { width: "48px", height: "48px", border: "2px solid white" },
      userButtonTrigger: { borderRadius: "50%", boxShadow: "0 3px 12px #64245e30" },
      userButtonPopoverCard: {
        width: "min(292px, calc(100vw - 32px))", borderRadius: "20px", boxShadow: shadow,
      },
      userButtonPopoverMain: { background: "var(--surface)", boxShadow: "none" },
      userPreview: { background: "var(--field-background)", padding: "16px 20px" },
      userPreviewMainIdentifierText: { fontWeight: 700, color: "var(--primary)" },
      userPreviewSecondaryIdentifier: { color: "var(--text)" },
      userButtonPopoverActions: { padding: "8px", gap: "2px", border: 0 },
      userButtonPopoverCustomItemButton: menuAction,
      userButtonPopoverActionButton: menuAction,
      userButtonPopoverActionButtonIcon: { color: "var(--primary)" },
      userButtonPopoverActionButtonText: { fontSize: ".875rem", fontWeight: 600 },
    },
  },
};

export const localization = {
  signIn: { start: { title: "Welcome back", subtitle: "Sign in to your wish list" } },
  signUp: { start: { title: "Create your account", subtitle: "Start your first wish list" } },
};
