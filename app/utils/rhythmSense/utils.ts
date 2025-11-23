export const generatePlayfulCount = () => {
  const seed = Date.now()
  const base = (seed % 200) + 120
  const variance = Math.floor(Math.random() * 40)
  return base + variance
}

