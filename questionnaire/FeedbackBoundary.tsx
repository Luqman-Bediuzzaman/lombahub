"use client";
import {Component, type ReactNode} from "react";
import FeedbackWidget from "./FeedbackWidget";

// A render/effect failure in the optional survey must not remove the public shell.
class FeedbackBoundary extends Component<{children:ReactNode},{failed:boolean}> {
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 render(){return this.state.failed?null:this.props.children;}
}
export default function IsolatedFeedback({blocked=false}:{blocked?:boolean}){
 return <FeedbackBoundary><FeedbackWidget blocked={blocked}/></FeedbackBoundary>;
}
