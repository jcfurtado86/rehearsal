import React, { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { Experience } from "./Experience";
import { AvatarErrorBoundary } from "./AvatarErrorBoundary";

interface AvatarSceneProps {
    isLeiaSpeaking?: boolean;
    audioStream?: MediaStream | null;
}

export const AvatarScene: React.FC<AvatarSceneProps> = React.memo(({
    isLeiaSpeaking,
    audioStream,
}) => {
    return (
        <AvatarErrorBoundary>
            <div className="w-full h-full bg-[#2d2d2d]">
                <Canvas
                    shadows
                    camera={{ position: [0, 0, 10], fov: 20 }}
                    style={{ height: "100%", width: "100%" }}
                >
                    <Suspense fallback={null}>
                        <Experience
                            isLeiaSpeaking={isLeiaSpeaking}
                            audioStream={audioStream}
                        />
                    </Suspense>
                </Canvas>
            </div>
        </AvatarErrorBoundary>
    );
}, (prevProps, nextProps) => {
    return (
        prevProps.isLeiaSpeaking === nextProps.isLeiaSpeaking &&
        prevProps.audioStream?.id === nextProps.audioStream?.id
    );
});
