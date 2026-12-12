// library/examples.ts — whole diagrams, each with a title that says what it
// shows: files of the app (doc/file.ts), made in the app and saved from it.
// The first is the diagram of a first visit.
export interface Example { title: string; file: string }
export const EXAMPLES: Example[] = [
  { title: 'A monotone map and its image', file: '{"format":"finite-dualities","version":1,"app":"1.0.0-dev","objects":[{"kind":"drawing","id":"o1","side":"points","at":[280,206],"name":"P","labels":["a","b","c"],"order":[[0,1],[0,2]],"positions":[[0.5,0],[0.1,1],[0.9,1]]},{"kind":"drawing","id":"o2","side":"points","at":[280,600],"name":"Q","labels":["α","β"],"order":[[0,1]],"positions":[[0.5,0],[0.5,1]]}],"arrows":[{"kind":"map","id":"a1","name":"f","side":"points","from":"o1","to":"o2","values":[[0,0],[1,1],[2,1]]}]}' },
];
