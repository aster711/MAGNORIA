
import React from 'react';

const Spinner: React.FC = () => {
    return (
        <div className="w-16 h-16 border-4 border-dashed rounded-full animate-spin border-brand-neon"></div>
    );
};


export const LoadingOverlay: React.FC = () => {
    const messages = [
        "モデルを起動中...",
        "ピクセルを調整中...",
        "創造力を注入中...",
        "AIが魔法をかけています...",
        "もうすぐ完了です..."
    ];
    
    const [message, setMessage] = React.useState(messages[0]);

    React.useEffect(() => {
        let index = 0;
        const intervalId = setInterval(() => {
            index = (index + 1) % messages.length;
            setMessage(messages[index]);
        }, 2000);

        return () => clearInterval(intervalId);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <div className="fixed inset-0 bg-brand-dark bg-opacity-90 flex flex-col items-center justify-center z-50">
            <Spinner />
            <p className="text-brand-light text-lg mt-4 animate-pulse">{message}</p>
        </div>
    );
};
