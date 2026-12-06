import WireCell from './WireCell';
export default function Backdrop() {
  return (<div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
    <div className="bd-dots absolute inset-0 opacity-[0.07] [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:26px_26px] [mask-image:linear-gradient(to_bottom,black,transparent_90%)]" />
    <div className="opacity-40"><WireCell size={320} cls="-left-24 top-24" tilt={55} d={0} /><WireCell size={260} cls="-right-16 top-10" tilt={60} d={1} spin={50} /><WireCell size={300} cls="-bottom-24 right-[10%]" tilt={52} d={2} blur={1} /><WireCell size={160} cls="bottom-[12%] left-[8%]" tilt={62} d={4} blur={2} /></div></div>);
}
