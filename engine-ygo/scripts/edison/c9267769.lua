--閃光弾
--Flashbang
--Learn Retro edison version: battle-damage triggers like Don Zaloog miss the timing when Flashbang is activated (the chained trigger does nothing), per the Edison rulings archive for Flashbang.
local s,id=GetID()
function s.initial_effect(c)
	--Activate
	local e1=Effect.CreateEffect(c)
	e1:SetType(EFFECT_TYPE_ACTIVATE)
	e1:SetCode(EVENT_BATTLE_DAMAGE)
	e1:SetCondition(s.condition)
	e1:SetOperation(s.activate)
	c:RegisterEffect(e1)
end
function s.condition(e,tp,eg,ep,ev,re,r,rp)
	return eg:GetFirst():IsControler(1-tp) and Duel.GetAttackTarget()==nil
end
function s.activate(e,tp,eg,ep,ev,re,r,rp)
	for i=1,Duel.GetCurrentChain()-1 do
		local te,p=Duel.GetChainInfo(i,CHAININFO_TRIGGERING_EFFECT,CHAININFO_TRIGGERING_PLAYER)
		if p==1-tp and te and te:GetCode()==EVENT_BATTLE_DAMAGE and te:IsHasType(EFFECT_TYPE_TRIGGER_O+EFFECT_TYPE_TRIGGER_F) then
			Duel.NegateEffect(i)
		end
	end
	Duel.SkipPhase(1-tp,PHASE_BATTLE,RESET_PHASE|PHASE_END,1,1)
	Duel.SkipPhase(1-tp,PHASE_MAIN2,RESET_PHASE|PHASE_END,1)
end
