import React from "react";
import { Environment, useTexture } from "@react-three/drei";
import { Avatar } from "./Avatar";

export function Experience() {
    const texture = useTexture("/textures/avatarBackground.jpg");

    return (
        <>
            <Avatar position={[0, -5, 5]} scale={3} />
            <Environment preset="sunset" />
            <mesh position={[0, 0, -2]}>
                <planeGeometry args={[20, 20]} />
                <meshBasicMaterial map={texture} />
            </mesh>
        </>
    );
}
