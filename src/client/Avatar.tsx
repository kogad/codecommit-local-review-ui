// CodeCommit にはユーザーアイコンが無いので、GitHub のアバター位置に
// イニシャル入りの円を置いてレイアウトを揃える。
export function Avatar({ name, size = 20 }: { name?: string; size?: number }) {
  const initial = (name ?? "?").charAt(0).toUpperCase();
  return (
    <span
      className="gh-avatar"
      title={name}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.45) }}
    >
      {initial}
    </span>
  );
}
