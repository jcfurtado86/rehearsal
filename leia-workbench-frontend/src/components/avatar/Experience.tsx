import React from "react";
import { Environment, useTexture } from "@react-three/drei";
import { Avatar } from "./Avatar";
import { useThree } from "@react-three/fiber";

interface ExperienceProps {
    isLeiaSpeaking?: boolean;
    audioStream?: MediaStream | null;
}

export const Experience = React.memo(function Experience({
    isLeiaSpeaking,
    audioStream,
}: ExperienceProps) {
    const texture = useTexture("/textures/avatarBackground.jpg");
    const viewport = useThree((state) => state.viewport);

    return (
        <>
            <Avatar
                position={[0, -5, 5]}
                scale={3}
                isLeiaSpeaking={isLeiaSpeaking}
                audioStream={audioStream}
            />
            <Environment preset="sunset" />
            <mesh>
                <planeGeometry args={[viewport.width, viewport.height]} />
                <meshBasicMaterial map={texture} />
            </mesh>
        </>
    );
}, (prevProps, nextProps) => {
    return (
        prevProps.isLeiaSpeaking === nextProps.isLeiaSpeaking &&
        prevProps.audioStream?.id === nextProps.audioStream?.id
    );
});
