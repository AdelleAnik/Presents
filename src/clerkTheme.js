const shadow = "0 18px 55px rgba(77, 32, 88, .16), 0 3px 10px rgba(77, 32, 88, .06)";

const form = {
  elements: {
    rootBox: { width: "100%", minWidth: 0 },
    cardBox: { width: "100%", maxWidth: "100%", borderRadius: "24px", boxShadow: shadow },
    card: { padding: "clamp(20px, 6vw, 36px)", gap: "24px" },
    headerTitle: { color: "#682070", fontSize: "1.55rem", fontWeight: 750, letterSpacing: "-.035em" },
    headerSubtitle: { fontSize: ".94rem", color: "#725b76" },
    socialButtonsBlockButton: { minHeight: "46px", borderRadius: "14px" },
    socialButtonsBlockButtonText: { fontSize: ".94rem", fontWeight: 600 },
    formFieldInput: { minHeight: "46px", borderRadius: "12px", fontSize: "16px" },
    formButtonPrimary: {
      minHeight: "46px", borderRadius: "24px", fontSize: ".96rem", fontWeight: 700,
      background: "linear-gradient(105deg, #762580, #a52c73)",
      boxShadow: "0 5px 14px #76258026",
      "&:hover": { background: "#682070" },
    },
    footerActionLink: { color: "#762580", fontWeight: 700 },
  },
};

export const appearance = {
  variables: {
    colorPrimary: "#762580",
    colorText: "#35213f",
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
      userButtonPopoverActionButton: { minHeight: "40px", paddingBlock: "10px", "&:hover": { backgroundColor: "#fff1f8" } },
      userButtonPopoverActionButtonIcon: { color: "#762580" },
      userButtonPopoverActionButtonText: { fontSize: ".875rem", fontWeight: 600 },
    },
  },
};

export const localization = {
  signIn: { start: { title: "Welcome back", subtitle: "Sign in to your wish list" } },
  signUp: { start: { title: "Create your account", subtitle: "Start your first wish list" } },
};
