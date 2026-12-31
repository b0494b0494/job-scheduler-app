export function getServerSideProps() {
  return { redirect: { destination: '/interviews', permanent: false } };
}

export default function Home() {
  return null;
}
