import { useAuth } from "@clerk/clerk-react";
import { Link } from "react-router-dom";

export default function BrandLink({ className = "brand", children = "Presents" }) {
  const { isSignedIn } = useAuth();

  return <Link className={className} to={isSignedIn ? "/dashboard" : "/"}>{children}</Link>;
}
