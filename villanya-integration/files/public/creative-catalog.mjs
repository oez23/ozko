// Shared by browser and server. Routes are deliberately fixed; user input cannot choose a service.
const image=(id,name,category,instruction,extra={})=>({id,name,category,kind:'image',instruction,...extra});
const linked=(id,name,category,path,description)=>({id,name,category,kind:'existing',path,description});
const video=(id,name,instruction)=>({id,name,category:'Film',kind:'video',instruction});
export const creativeTools=[
 {id:'video-script',name:'Immobilien-Drehbuch & Sprechertext',category:'Film',kind:'text',sourceRequired:false,instruction:'Write an editable real-estate video shot list and voice-over script in the language explicitly requested by the user (German, English or Turkish). Use only supplied verified property facts and visible source details. Never invent price, area, location, room connections, legal status or amenities. Distinguish observations from proposed visualizations. Return numbered scenes with camera direction, duration, spoken text and subtitle text. If critical facts are missing, mark them as questions for human review. Do not claim that audio or video was generated.'},
 image('architecture','Architektur rendern','Entwurf','Create a photorealistic architectural visualization from the source drawing or model view.'),
 image('interior','Innenraum rendern','Entwurf','Create a photorealistic interior visualization. Respect the source room geometry.'),
 image('landscape','Garten & Landschaft','Entwurf','Visualize the requested landscape design within the existing property boundaries.'),
 image('urban','Städtebau','Entwurf','Create a conceptual urban planning visualization from the source plan. Do not invent verified dimensions.'),
 image('floor-plan','Grundriss visualisieren','Entwurf','Color and furnish the source floor plan. Preserve wall topology, openings and labels. Do not invent dimensions.'),
 image('renovate-interior','Innenraum renovieren','Renovierung','Visualize the requested renovation of this interior.'),
 image('renovate-exterior','Fassade renovieren','Renovierung','Visualize the requested facade renovation.'),
 image('renovate-garden','Außenanlage renovieren','Renovierung','Visualize the requested garden renovation. Respect the indicated boundaries.'),
 image('space-design','Raumnutzung ändern','Renovierung','Explore the requested alternative room function and layout as a clearly conceptual design.'),
 image('staging','Virtuell einrichten','Renovierung','Add furniture to the empty room, using the optional references as furniture/style guidance. Preserve doors, windows, floor and outlook.'),
 image('material','Material wechseln','Renovierung','Replace only the requested surface material; preserve all other objects and geometry.'),
 image('empty','Möbel & Objekte entfernen','Bearbeitung','Remove only the specified objects. Reconstruct hidden areas plausibly; do not claim reconstructed details as real.'),
 image('edit','Bild nach Anweisung bearbeiten','Bearbeitung','Apply only the requested changes. Reference images are guidance, not replacements for the source property.'),
 image('annotated','Nach Markierung bearbeiten','Bearbeitung','Use the final reference as an annotated copy. Apply the marked changes to the first image and omit annotations from the output.'),
 image('rerender','Fotorealistisch aufbereiten','Bearbeitung','Improve photorealism, light and material rendering while preserving the source composition and architecture.'),
 image('perspective','Neue Perspektive','Perspektiven','Create the requested camera viewpoint. Unseen geometry is speculative; retain the recognizable property design.'),
 image('time-of-day','Licht & Tageszeit','Perspektiven','Change only lighting, atmosphere and time of day as requested. Preserve the actual property.'),
 image('text-image','Bild aus Text','Entwurf','Create the requested architectural concept visualization.',{sourceRequired:false}),
 image('moodboard','Moodboard','Präsentation','Create a curated design moodboard with coherent materials, furniture and color samples.',{sourceRequired:false}),
 image('sketch','Foto als Skizze','Präsentation','Convert the source to the requested architectural sketch style.'),
 image('drawing','Ansicht & Schnitt als Entwurf','Präsentation','Create a conceptual architectural elevation or section from the image. No certified drawing, hidden dimensions or engineering claims.'),
 image('poster-ai','Gestaltetes Projektposter','Präsentation','Design a project presentation poster from the source and supplied text. Do not invent property facts.'),
 linked('photo','Foto optimieren','Bearbeitung','/photo-editor','Belichtung, Farbe, Ausschnitt und Perspektive lokal bearbeiten.'),
 linked('local-staging','Bereich lokal bearbeiten','Bearbeitung','/staging','Bereich markieren, lokal entfernen oder möblieren und vergleichen.'),
 linked('upscale','4×-Vergrößerung','Bearbeitung','/room-staging','Vorhandene lokale KI-Superauflösung mit Größenprüfung.'),
 linked('local-room','Ganzraum mit Möbelreferenzen','Renovierung','/room-staging','Bodenfläche und mehrere Möbel mit eigenen Referenzen planen.'),
 linked('cad','CAD & Grundriss prüfen','Entwurf','/cad-recognition','Vorhandene lokale Bauteilerkennung mit manueller Prüfung.'),
 linked('poster','Exposé & QR-Poster','Präsentation','/expose','Objektdaten und Bilder für Druck und PDF gestalten.'),
 linked('photo-branding','Logo & Wasserzeichen auf Fotos','Präsentation','/photo-branding','Eigene Texte und Logos lokal auf Einzelbilder oder eine Bildserie setzen.'),
 linked('branding','Logo & Branding im Film','Präsentation','/image-to-video','Vorhandenes Branding mit Logo, Farben und Kontaktdaten.'),
 {id:'design-analysis',name:'Designanalyse',category:'Entwurf',kind:'text',instruction:'Analyze only visible architectural and interior elements: materials, colors, light, circulation and design coherence. Distinguish observations from suggestions, hidden or unverifiable facts. Respond in German. No structural or code-compliance certification.'},
 {id:'prompt-helper',name:'Promptassistent',category:'Bearbeitung',kind:'text',instruction:'Analyze the supplied architectural images and user intent. Write a precise image-editing prompt in German, explicitly listing what to preserve, what to change and what cannot be inferred from the photo.'},
 linked('local-video','Lokaler Film aus Bildern','Film','/image-to-video','Mehrere Fotos, Kamerabewegung, Musik und Übergänge lokal als MP4.'),
 linked('walkthrough','KI-Kamerafahrt','Film','/walkthrough','Vorhandener Higgsfield-Anschluss mit gesonderter Kostenfreigabe.'),
 video('image-video','Bild zu Video','Animate the first image with smooth cinematic camera motion. Use the optional end image as the target.'),
 video('timelapse','Architektur- & Raumzeitraffer','Show the requested transformation as a coherent cinematic timelapse. Preserve camera continuity and property identity.'),
 video('architecture-film','Architektur- & Innenraumfilm','Create sequential cinematic shots of the supplied architectural spaces. Keep geometry consistent across shots.'),
 video('presenter-film','Immobilienfilm mit Person','Use the property images and the explicitly supplied person reference for a real-estate presentation. Do not invent identity or consent.'),
 video('multi-reference','Film mit mehreren Referenzen','Use up to eight reference images to create a coherent cinematic sequence. Respect the supplied scene order.'),
 linked('editor','Videoschnitt & Ton','Film','/video-editor','Zeitleiste, Clips, Musik, Sprachspur und Export im bestehenden Editor.'),
 linked('presenter','Aufnahme & Teleprompter','Film','/presenter','Eigene Sprecheraufnahme und vorhandene Präsentationswerkzeuge.'),
 linked('captions','Untertitel & Sprachbearbeitung','Film','/word-cut','Vorhandene Transkript- und Wortbearbeitung öffnen.')
];
export const categories=['Alle','Entwurf','Renovierung','Bearbeitung','Perspektiven','Präsentation','Film'];
export const creativeChecks=['Geometrie, Fenster und Türen geprüft','Aussicht, Grundstück und Objektgrenzen geprüft','Materialien, Einrichtung und Personen geprüft','Text, Details und Nutzungsrechte geprüft'];
export function creativeTool(id){return creativeTools.find(tool=>tool.id===id);}
export function compileCreativePrompt(plan){
 const tool=creativeTool(plan.toolId);if(!tool||tool.kind==='existing')throw Error('Werkzeug nicht verfügbar.');
 return [tool.instruction,'Source images appear first, followed by optional reference images.',
  'Source image count: '+plan.sources.length+'. Reference image count: '+plan.references.length+'.',
  'Requested style: '+plan.style+'. Lighting: '+plan.lighting+'. Camera/view: '+plan.camera+'.',
  'Requested composition: '+plan.format+'. Quality: '+plan.quality+'.',
  plan.kind==='video'?'Duration per scene: '+plan.seconds+' seconds. Scene order follows source order. Audio: '+(plan.sound?'requested':'off')+'.':'',
  'User instructions: '+plan.prompt,
  'Preserve existing property facts unless an explicit conceptual change is requested. Do not add logos, addresses or dimensions not supplied. Output is an unverified design concept, never construction evidence.'
 ].filter(Boolean).join('\n');
}
