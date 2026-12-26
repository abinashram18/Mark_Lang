import { Box3, Mesh, Object3D, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { buildModel } from '../src/ui/mascot/three/models.ts'
import { MASCOTS } from '../src/ui/mascot/Mascot.tsx'
import { LIPS } from '../src/ui/mascot/visemes.ts'

/** Every point of the mouth, so two mouth positions can be compared. */
function mouthPoints(root: Object3D): number[] {
  const points: number[] = []
  root.updateMatrixWorld(true)
  root.getObjectByName('mouth')!.traverse((part) => {
    const mesh = part as Mesh
    if (!mesh.isMesh) return
    const at = mesh.geometry.attributes.position
    const v = new Vector3()
    for (let i = 0; i < at.count; i++) points.push(...v.fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld).toArray())
  })
  return points
}

const difference = (a: number[], b: number[]) => Math.max(...a.map((value, i) => Math.abs(value - b[i])))

describe.each(MASCOTS)('the 3D %s', (id) => {
  it('fits inside its frame, with its rewards on', () => {
    const model = buildModel(id, ['streak-7', 'a0-passed', 'week-5', 'points-500', 'streak-30'])
    model.mouth(LIPS.rest, 0.01)
    model.root.updateMatrixWorld(true)
    const box = new Box3().setFromObject(model.root)
    expect(box.min.x).toBeGreaterThan(-1.45)
    expect(box.max.x).toBeLessThan(1.45)
    expect(box.min.y).toBeGreaterThan(-1.66)
    expect(box.max.y).toBeLessThan(1.66)
  })

  it('wears what was earned', () => {
    const names = ['sunglasses', 'grad-hat', 'headphones', 'scarf', 'medal']
    const dressed = buildModel(id, ['streak-7', 'a0-passed', 'week-5', 'points-500', 'streak-30']).root
    const plain = buildModel(id, []).root
    for (const name of names) {
      expect(dressed.getObjectByName(name), name).toBeTruthy()
      expect(plain.getObjectByName(name), name).toBeFalsy()
    }
  })

  it('moves its mouth differently for different sounds', () => {
    const model = buildModel(id, [])
    model.mouth(LIPS.mbp, 0)
    const closed = mouthPoints(model.root)
    model.mouth(LIPS.aa, 0)
    expect(difference(closed, mouthPoints(model.root))).toBeGreaterThan(0.08)
  })

  it('has eyes that can look and blink, and moves on its own', () => {
    const model = buildModel(id, [])
    expect(model.eyes).toHaveLength(2)
    expect(() => model.move(1.3, 0.8)).not.toThrow()
  })
})
