import Link from 'next/link';

export const UploadBtn = () => {
  return (
    <Link
      href='/upload'
      className='px-4 py-2 bg-blue-300 text-white rounded hover:bg-blue-500 size-5'
    >
      Upload Video
    </Link>
  );
};
