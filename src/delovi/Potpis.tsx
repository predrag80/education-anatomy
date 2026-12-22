/** Navođenje autora je uslov licenci 3D modela, pa mora da ostane vidljivo. */
export function Potpis({ className }: { className: string }) {
  const veza = 'underline underline-offset-2'
  return (
    <p lang="en" className={`text-xs leading-snug ${className}`}>
      3D: <a className={veza} href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html" target="_blank" rel="noreferrer">BodyParts3D</a>,
      © The Database Center for Life Science, CC BY-SA 2.1 JP;{' '}
      <a className={veza} href="https://doi.org/10.48539/HBM352.BTSQ.586" target="_blank" rel="noreferrer">HuBMAP</a>, Browne & Schlehlein, CC BY 4.0
    </p>
  )
}
