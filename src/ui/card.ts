export interface CardFacts {
  /** The learner's buddy as SVG markup, wearing what was earned. */
  buddy: string
  title: string
  lines: string[]
}

const SIZE = 1080

/** A square picture of the learner's progress, as a PNG. */
export async function progressCard({ buddy, title, lines }: CardFacts): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const paint = canvas.getContext('2d')
  if (!paint) throw new Error('This phone cannot draw pictures.')
  paint.fillStyle = '#0f8a5f'
  paint.fillRect(0, 0, SIZE, SIZE)
  paint.fillStyle = '#fffaf0'
  paint.fillRect(60, 60, SIZE - 120, SIZE - 120)

  const bird = new Image()
  bird.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(buddy)}`
  await bird.decode()
  paint.drawImage(bird, (SIZE - 420) / 2, 100, 420, 455)

  paint.fillStyle = '#1c1c28'
  paint.textAlign = 'center'
  const write = (text: string, y: number, size: number, bold = false) => {
    paint.font = `${bold ? '700 ' : ''}${size}px system-ui, sans-serif`
    paint.fillText(text, SIZE / 2, y, SIZE - 180)
  }
  write(title, 640, 56, true)
  lines.forEach((line, i) => write(line, 725 + i * 68, 44))
  write('Mozhi', 990, 36, true)

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture'))), 'image/png'),
  )
}
