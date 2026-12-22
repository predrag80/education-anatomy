/** Crediting the authors is a licence condition of the 3D models, so this must stay visible. */
export function Credits({ className }: { className: string }) {
  const linkClass = 'underline underline-offset-2'
  return (
    <p lang="en" className={`text-xs leading-snug ${className}`}>
      3D: <a className={linkClass} href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html" target="_blank" rel="noreferrer">BodyParts3D</a>,
      © The Database Center for Life Science, CC BY-SA 2.1 JP;{' '}
      <a className={linkClass} href="https://doi.org/10.48539/HBM352.BTSQ.586" target="_blank" rel="noreferrer">HuBMAP</a>, Browne & Schlehlein, CC BY 4.0
    </p>
  )
}
