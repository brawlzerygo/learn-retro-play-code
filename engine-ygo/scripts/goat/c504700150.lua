--原子ホタル
--Atomic Firefly
--Learn Retro goat version (ported from the Edison version, 2026-12-02; the goatformat.com rulings say the same): it must be face-up when the attack is declared; a Set Firefly flipped by the attack and destroyed deals no damage (Edison rulings for Atomic Firefly).
local s,id=GetID()
--plays in place of the Goat-era version (id 504700150), whose alias is the card
function s.initial_effect(c)
	--damage
	local e1=Effect.CreateEffect(c)
	e1:SetDescription(aux.Stringid(id,0))
	e1:SetCategory(CATEGORY_DAMAGE)
	e1:SetType(EFFECT_TYPE_SINGLE+EFFECT_TYPE_TRIGGER_F)
	e1:SetProperty(EFFECT_FLAG_PLAYER_TARGET)
	e1:SetCode(EVENT_BATTLE_DESTROYED)
	e1:SetCondition(s.condition)
	e1:SetTarget(s.target)
	e1:SetOperation(s.operation)
	c:RegisterEffect(e1)
	--Edison: remember that it was face-up when chosen as the attack target
	local e2=Effect.CreateEffect(c)
	e2:SetType(EFFECT_TYPE_SINGLE+EFFECT_TYPE_CONTINUOUS)
	e2:SetProperty(EFFECT_FLAG_CANNOT_DISABLE)
	e2:SetCode(EVENT_BE_BATTLE_TARGET)
	e2:SetOperation(function(e)
		local c=e:GetHandler()
		c:ResetFlagEffect(id)
		if c:IsFaceup() then c:RegisterFlagEffect(id,RESET_PHASE|PHASE_DAMAGE,0,1) end
	end)
	c:RegisterEffect(e2)
end
function s.condition(e,tp,eg,ep,ev,re,r,rp)
	e:SetLabel(e:GetHandler():GetReasonPlayer())
	local c=e:GetHandler()
	return c:IsReason(REASON_BATTLE) and c:IsPreviousPosition(POS_FACEUP)
		and (Duel.GetAttacker()==c or c:HasFlagEffect(id))
end
function s.target(e,tp,eg,ep,ev,re,r,rp,chk,chkc)
	if chk==0 then return true end
	Duel.SetTargetPlayer(e:GetLabel())
	Duel.SetTargetParam(1000)
	Duel.SetOperationInfo(0,CATEGORY_DAMAGE,nil,0,e:GetLabel(),1000)
end
function s.operation(e,tp,eg,ep,ev,re,r,rp)
	local p,d=Duel.GetChainInfo(0,CHAININFO_TARGET_PLAYER,CHAININFO_TARGET_PARAM)
	Duel.Damage(p,d,REASON_EFFECT)
end