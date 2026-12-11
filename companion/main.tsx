import { createRoot } from 'react-dom/client'
import CompanionRobot from './companion-robot'

// Mounts the 3D companion robot into the Home page hero
const el = document.getElementById('companion-robot-root')

if (el) {
  createRoot(el).render(
    <CompanionRobot
      id='companion-robot'
      screenTitle='PERCEPTION'
      screenTagline='ROBOTICS'
      ledColor='#00d4ff'
      titleFont={{ fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontWeight: 700 }}
      size={520}
      label='Perception, a white companion robot. Press to open its visor.'
    />
  )
}
