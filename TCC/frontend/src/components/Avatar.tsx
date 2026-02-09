import React, { useState, useEffect, useRef } from "react";
import { useGraph, useFrame } from "@react-three/fiber";
import { useGLTF, useAnimations, useFBX } from "@react-three/drei";
import { SkeletonUtils } from "three-stdlib";
import { VISEMES } from "wawa-lipsync";
import { lipsyncManager, connectAudioToLipsync, disconnectAudio } from "@/lib/lipsync";
import * as THREE from "three";

interface AvatarProps {
  text?: string;
  audioUrl?: string;
  duration?: number;
  onAudioEnd?: () => void;
  position?: [number, number, number];
  scale?: number;
}

export function Avatar({
  text = "",
  audioUrl,
  duration,
  onAudioEnd,
  position = [0, -5, 5],
  scale = 3,
  ...props
}: AvatarProps) {
  const { scene } = useGLTF("/models/674d75af3c0313725248ed0d.glb");
  const clone = React.useMemo(() => SkeletonUtils.clone(scene), [scene]);
  const { nodes, materials } = useGraph(clone) as { nodes: any; materials: any };

  const { animations: idleAnimation } = useFBX("/animations/Idle.fbx");

  // Set animation name
  if (idleAnimation[0]) {
    idleAnimation[0].name = "Idle";
  }

  const [animation] = useState("Idle");
  const group = useRef<THREE.Group>(null);
  const { actions } = useAnimations([idleAnimation[0]], group);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const isPlayingRef = useRef(false);

  // Smoothing configuration for morph target transitions
  const smoothingSpeed = 0.15;

  // Store onAudioEnd in a ref to avoid re-triggering effects when it changes
  const onAudioEndRef = useRef(onAudioEnd);
  onAudioEndRef.current = onAudioEnd;

  // Initialize idle animation
  useEffect(() => {
    actions[animation] && actions[animation]?.reset().fadeIn(0.5).play();
    return () => {
      actions[animation] && actions[animation]?.fadeOut(0.5);
    };
  }, [animation, actions]);

  // Handle audio playback with wawa-lipsync
  useEffect(() => {
    if (audioUrl && text && duration) {
      // Clean up previous audio
      disconnectAudio();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }

      // Create and connect audio element to lipsync
      const audio = connectAudioToLipsync(audioUrl, () => {
        isPlayingRef.current = false;

        // Reset morph targets when audio ends
        setTimeout(() => {
          if (nodes.Wolf3D_Head?.morphTargetDictionary) {
            Object.keys(nodes.Wolf3D_Head.morphTargetDictionary).forEach((key) => {
              const index = nodes.Wolf3D_Head.morphTargetDictionary[key];
              if (nodes.Wolf3D_Head.morphTargetInfluences) {
                nodes.Wolf3D_Head.morphTargetInfluences[index] = 0;
              }
              if (nodes.Wolf3D_Teeth?.morphTargetInfluences) {
                nodes.Wolf3D_Teeth.morphTargetInfluences[index] = 0;
              }
            });
          }
        }, 300);

        onAudioEndRef.current?.();
      });

      audioRef.current = audio;
      isPlayingRef.current = true;

      // Play audio
      audio.play().catch((err) => {
        console.error("Error playing audio:", err);
        isPlayingRef.current = false;
      });
    }

    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      isPlayingRef.current = false;
    };
  }, [audioUrl, text, duration, nodes]);

  // Helper function to lerp morph targets
  const lerpMorphTarget = (target: string, value: number, speed: number = smoothingSpeed) => {
    const headNode = nodes.Wolf3D_Head;
    const teethNode = nodes.Wolf3D_Teeth;

    if (headNode?.morphTargetDictionary && headNode?.morphTargetInfluences) {
      const headIndex = headNode.morphTargetDictionary[target];
      if (headIndex !== undefined) {
        headNode.morphTargetInfluences[headIndex] = THREE.MathUtils.lerp(
          headNode.morphTargetInfluences[headIndex],
          value,
          speed
        );
      }
    }

    if (teethNode?.morphTargetDictionary && teethNode?.morphTargetInfluences) {
      const teethIndex = teethNode.morphTargetDictionary[target];
      if (teethIndex !== undefined) {
        teethNode.morphTargetInfluences[teethIndex] = THREE.MathUtils.lerp(
          teethNode.morphTargetInfluences[teethIndex],
          value,
          speed
        );
      }
    }
  };

  // Animation frame loop for lipsync
  useFrame(() => {
    if (!isPlayingRef.current) return;

    // Process audio and get current viseme
    lipsyncManager.processAudio();
    const currentViseme = lipsyncManager.viseme;

    // Apply current viseme with smooth transition
    lerpMorphTarget(currentViseme, 1, smoothingSpeed);

    // Fade out other visemes
    Object.values(VISEMES).forEach((viseme) => {
      if (viseme !== currentViseme) {
        lerpMorphTarget(viseme, 0, smoothingSpeed * 0.5);
      }
    });
  });

  return (
    <group {...props} position={position} scale={scale} dispose={null} ref={group}>
      <primitive object={nodes.Hips} />
      <skinnedMesh
        geometry={nodes.Wolf3D_Hair.geometry}
        material={materials.Wolf3D_Hair}
        skeleton={nodes.Wolf3D_Hair.skeleton}
      />
      <skinnedMesh
        geometry={nodes.Wolf3D_Glasses.geometry}
        material={materials.Wolf3D_Glasses}
        skeleton={nodes.Wolf3D_Glasses.skeleton}
      />
      <skinnedMesh
        geometry={nodes.Wolf3D_Body.geometry}
        material={materials.Wolf3D_Body}
        skeleton={nodes.Wolf3D_Body.skeleton}
      />
      <skinnedMesh
        geometry={nodes.Wolf3D_Outfit_Bottom.geometry}
        material={materials.Wolf3D_Outfit_Bottom}
        skeleton={nodes.Wolf3D_Outfit_Bottom.skeleton}
      />
      <skinnedMesh
        geometry={nodes.Wolf3D_Outfit_Footwear.geometry}
        material={materials.Wolf3D_Outfit_Footwear}
        skeleton={nodes.Wolf3D_Outfit_Footwear.skeleton}
      />
      <skinnedMesh
        geometry={nodes.Wolf3D_Outfit_Top.geometry}
        material={materials.Wolf3D_Outfit_Top}
        skeleton={nodes.Wolf3D_Outfit_Top.skeleton}
      />
      <skinnedMesh
        name="EyeLeft"
        geometry={nodes.EyeLeft.geometry}
        material={materials.Wolf3D_Eye}
        skeleton={nodes.EyeLeft.skeleton}
        morphTargetDictionary={nodes.EyeLeft.morphTargetDictionary}
        morphTargetInfluences={nodes.EyeLeft.morphTargetInfluences}
      />
      <skinnedMesh
        name="EyeRight"
        geometry={nodes.EyeRight.geometry}
        material={materials.Wolf3D_Eye}
        skeleton={nodes.EyeRight.skeleton}
        morphTargetDictionary={nodes.EyeRight.morphTargetDictionary}
        morphTargetInfluences={nodes.EyeRight.morphTargetInfluences}
      />
      <skinnedMesh
        name="Wolf3D_Head"
        geometry={nodes.Wolf3D_Head.geometry}
        material={materials.Wolf3D_Skin}
        skeleton={nodes.Wolf3D_Head.skeleton}
        morphTargetDictionary={nodes.Wolf3D_Head.morphTargetDictionary}
        morphTargetInfluences={nodes.Wolf3D_Head.morphTargetInfluences}
      />
      <skinnedMesh
        name="Wolf3D_Teeth"
        geometry={nodes.Wolf3D_Teeth.geometry}
        material={materials.Wolf3D_Teeth}
        skeleton={nodes.Wolf3D_Teeth.skeleton}
        morphTargetDictionary={nodes.Wolf3D_Teeth.morphTargetDictionary}
        morphTargetInfluences={nodes.Wolf3D_Teeth.morphTargetInfluences}
      />
    </group>
  );
}

useGLTF.preload("/models/674d75af3c0313725248ed0d.glb");
