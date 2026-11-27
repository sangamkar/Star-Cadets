"""Rebuild the original synthetic navigator voice with ffmpeg and its Flite filter."""
from pathlib import Path
import subprocess
import json
from zlib import crc32
out = Path('public/voice')
out.mkdir(exist_ok=True)
lines = [
'Welcome to Star Cadet Academy! Tap a picture to hear your space name. Then tap the arrow.',
'Make your spacesuit! Tap each picture to change it, then tap the arrow.',
'Choose a planet to fly there.', 'Your rocket needs to refuel overnight! See you tomorrow, Cadet.',
'Feed glowing fuel cells into the rocket tank.', 'Look along the rover lights. Fit the next shape.',
'Turn the cargo to match the docking port.', 'Repair the rover. Tap the shape that goes in the empty space.',
'Turn the orange cargo until it fits the dark hole. Then tap Dock.',
'Boop! Try a smaller fuel cell.', 'Follow the shapes from the beginning. Which one comes next?',
'Look for the short corner. Turn your cargo to match.', 'Ignition! Up we go!', 'Wheels rolling!', 'Cargo docked!',
'Mission complete! You earned twenty five stars!', 'Our sun keeps every planet warm.',
'Jupiter is waking up. More adventures coming soon!', 'This planet is sleeping.',
'Helmet','Suit pattern','Ship color','Three, two, one, liftoff!',
'Captain Comet','Nova','Rocket Ranger','Star Pilot','Astro','Luna','Blaze','Orbit']
lines += [f'Fill the tank to {n}. Tap or drag a fuel cell into the tank.' for n in range(3,11)]
lines += [f'{n} in the tank. We need {k} more.' for n in range(1,10) for k in range(1,11-n)]
lines += [f'Join two fuel tanks to reach {n}.' for n in range(3,11)]
manifest = {}
for line in lines:
    name = hex(crc32(line.encode()))[2:]+'.mp3'
    manifest[line] = name
    if (out/name).exists():
        continue
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','lavfi','-i','flite=voice=slt:text='+line.replace(',','\\,'),'-b:a','32k',str(out/name)],check=True)
Path('src/content/voice.json').write_text(json.dumps(manifest,indent=2)+'\n')
