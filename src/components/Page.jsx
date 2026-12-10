export default function Page({ children, wide }) {
  return <div className={'page' + (wide ? ' page-wide' : '')}>{children}</div>;
}
