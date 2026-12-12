import { Navigate, useParams } from 'react-router-dom';
export default function QuestionGraphPage() {
  const { id } = useParams();
  return <Navigate replace to={`/problem/${encodeURIComponent(id)}#knowledge`} />;
}
