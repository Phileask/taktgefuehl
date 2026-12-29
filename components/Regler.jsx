// Drehknopf und Fader. Bewegung und Anzeige übernimmt lib/desk.js über die id.
export const Knopf = ({ id, name, ort, children }) => <div className="kn"><div className="knob" id={id} role="slider" tabIndex={0} aria-label={`${name} ${ort}`} aria-valuenow={0} /><span aria-hidden="true">{name}</span>{children}</div>;
export const Fader = ({ id, name, quer }) => <div className={`fad ${quer ? 'h' : 'v'}`} id={id} role="slider" tabIndex={0} aria-label={name} aria-valuenow={0}><div className="cap" /></div>;
