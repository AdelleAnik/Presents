import "./ListLoader.css";

export default function ListLoader({ children }) {
  return (
    <div className="list-loader" role="status">
      <span className="list-loader-icon" aria-hidden="true">🎁</span>
      {children}
    </div>
  );
}
